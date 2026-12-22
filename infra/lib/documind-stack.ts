import * as cdk from "aws-cdk-lib";
import * as bedrock from "aws-cdk-lib/aws-bedrock";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecr from "aws-cdk-lib/aws-ecr";
import * as ecs from "aws-cdk-lib/aws-ecs";
import * as ecsPatterns from "aws-cdk-lib/aws-ecs-patterns";
import * as iam from "aws-cdk-lib/aws-iam";
import * as logs from "aws-cdk-lib/aws-logs";
import * as s3 from "aws-cdk-lib/aws-s3";
import { Construct } from "constructs";

export interface DocuMindStackProps extends cdk.StackProps {
  githubRepo: string;
}

export class DocuMindStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: DocuMindStackProps) {
    super(scope, id, props);

    // CloudFormation parameters for Bedrock vector store & model configuration
    // (Bedrock Knowledge Bases require a pre-provisioned vector store such as
    // OpenSearch Serverless or S3 Vectors; see README.md for prerequisites.)
    const embeddingModelArn = new cdk.CfnParameter(this, "EmbeddingModelArn", {
      type: "String",
      default: `arn:aws:bedrock:${this.region}::foundation-model/amazon.titan-embed-text-v2:0`,
      description: "Bedrock embedding model ARN for Knowledge Base indexing.",
    });

    const foundationModelArn = new cdk.CfnParameter(this, "FoundationModelArn", {
      type: "String",
      default: `arn:aws:bedrock:${this.region}::foundation-model/anthropic.claude-3-5-sonnet-20241022-v2:0`,
      description: "Bedrock foundation model ARN for RetrieveAndGenerate.",
    });

    const openSearchCollectionArn = new cdk.CfnParameter(
      this,
      "OpenSearchCollectionArn",
      {
        type: "String",
        default: "",
        description:
          "Optional OpenSearch Serverless collection ARN. Leave empty to skip CfnKnowledgeBase creation and wire an existing KNOWLEDGE_BASE_ID.",
      }
    );

    const createKnowledgeBase = new cdk.CfnCondition(
      this,
      "CreateKnowledgeBaseCondition",
      {
        expression: cdk.Fn.conditionNot(
          cdk.Fn.conditionEquals(openSearchCollectionArn.valueAsString, "")
        ),
      }
    );

    // 1. Private Encrypted S3 Bucket for User Documents
    const documentsBucket = new s3.Bucket(this, "DocumentsBucket", {
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      versioned: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // 2. ECR Repository for Container Images
    const repository = new ecr.Repository(this, "AppRepository", {
      repositoryName: "documind-ai",
      imageScanOnPush: true,
      lifecycleRules: [{ maxImageCount: 10 }],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // 3. Networking (VPC)
    const vpc = new ec2.Vpc(this, "AppVpc", {
      maxAzs: 2,
      natGateways: 1,
    });

    // 4. CloudWatch Log Group
    const logGroup = new logs.LogGroup(this, "AppLogGroup", {
      logGroupName: "/ecs/documind-ai",
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // 5. Bedrock Knowledge Base Service Role (used when KB is provisioned)
    const kbServiceRole = new iam.Role(this, "BedrockKbServiceRole", {
      assumedBy: new iam.ServicePrincipal("bedrock.amazonaws.com"),
    });
    documentsBucket.grantRead(kbServiceRole, "documents/*");
    kbServiceRole.addToPolicy(
      new iam.PolicyStatement({
        actions: ["bedrock:InvokeModel"],
        resources: [embeddingModelArn.valueAsString],
      })
    );

    // Optional L1 Bedrock Knowledge Base + S3 Data Source
    const knowledgeBase = new bedrock.CfnKnowledgeBase(
      this,
      "DocuMindKnowledgeBase",
      {
        name: "documind-knowledge-base",
        roleArn: kbServiceRole.roleArn,
        knowledgeBaseConfiguration: {
          type: "VECTOR",
          vectorKnowledgeBaseConfiguration: {
            embeddingModelArn: embeddingModelArn.valueAsString,
          },
        },
        storageConfiguration: {
          type: "OPENSEARCH_SERVERLESS",
          opensearchServerlessConfiguration: {
            collectionArn: openSearchCollectionArn.valueAsString,
            vectorIndexName: "documind-index",
            fieldMapping: {
              vectorField: "embedding",
              textField: "text",
              metadataField: "metadata",
            },
          },
        },
      }
    );
    knowledgeBase.cfnOptions.condition = createKnowledgeBase;

    const dataSource = new bedrock.CfnDataSource(
      this,
      "DocuMindS3DataSource",
      {
        name: "documind-s3-documents",
        knowledgeBaseId: knowledgeBase.attrKnowledgeBaseId,
        dataSourceConfiguration: {
          type: "S3",
          s3Configuration: {
            bucketArn: documentsBucket.bucketArn,
            inclusionPrefixes: ["documents/"],
          },
        },
      }
    );
    dataSource.cfnOptions.condition = createKnowledgeBase;

    // 6. ECS Fargate Cluster & ALB Service
    const cluster = new ecs.Cluster(this, "AppCluster", { vpc });

    const fargateService =
      new ecsPatterns.ApplicationLoadBalancedFargateService(
        this,
        "DocuMindService",
        {
          cluster,
          cpu: 512,
          memoryLimitMiB: 1024,
          desiredCount: 1,
          publicLoadBalancer: true,
          taskImageOptions: {
            image: ecs.ContainerImage.fromEcrRepository(repository, "latest"),
            containerPort: 3000,
            logDriver: ecs.LogDrivers.awsLogs({
              streamPrefix: "documind",
              logGroup,
            }),
            environment: {
              APP_ENV: "production",
              STORAGE_PROVIDER: "s3",
              AI_PROVIDER: "bedrock",
              INGESTION_PROVIDER: "bedrock",
              AWS_REGION: this.region,
              DOCUMENTS_BUCKET: documentsBucket.bucketName,
              BEDROCK_MODEL_ARN: foundationModelArn.valueAsString,
            },
          },
        }
      );

    fargateService.targetGroup.configureHealthCheck({
      path: "/api/health",
      healthyHttpCodes: "200",
    });

    // Least-privilege IAM permissions for ECS Task Role
    documentsBucket.grantReadWrite(
      fargateService.taskDefinition.taskRole,
      "documents/*"
    );
    fargateService.taskDefinition.taskRole.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: [
          "bedrock:RetrieveAndGenerate",
          "bedrock:Retrieve",
          "bedrock:InvokeModel",
          "bedrock:StartIngestionJob",
          "bedrock:GetIngestionJob",
        ],
        resources: ["*"],
      })
    );

    // 7. GitHub Actions OIDC Provider & Deployment Role
    const githubOidc = new iam.OpenIdConnectProvider(this, "GitHubOidc", {
      url: "https://token.actions.githubusercontent.com",
      clientIds: ["sts.amazonaws.com"],
    });

    const deployRole = new iam.Role(this, "GitHubActionsDeployRole", {
      assumedBy: new iam.WebIdentityPrincipal(githubOidc.openIdConnectProviderArn, {
        StringEquals: {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        },
        StringLike: {
          "token.actions.githubusercontent.com:sub": `repo:${props.githubRepo}:*`,
        },
      }),
      description: "Least-privilege role for GitHub Actions ECS/ECR deployment",
    });

    repository.grantPullPush(deployRole);
    deployRole.addToPolicy(
      new iam.PolicyStatement({
        actions: ["ecs:UpdateService", "ecs:DescribeServices"],
        resources: [fargateService.service.serviceArn],
      })
    );

    new cdk.CfnOutput(this, "DocumentsBucketName", {
      value: documentsBucket.bucketName,
    });
    new cdk.CfnOutput(this, "EcrRepositoryUri", {
      value: repository.repositoryUri,
    });
    new cdk.CfnOutput(this, "LoadBalancerDns", {
      value: fargateService.loadBalancer.loadBalancerDnsName,
    });
    new cdk.CfnOutput(this, "GitHubDeployRoleArn", {
      value: deployRole.roleArn,
    });
  }
}
