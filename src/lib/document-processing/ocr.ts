import type { SupportedExtension } from "@/types";

export interface OcrResult {
  supported: boolean;
  text: string;
  note: string;
}

export interface ImageOcrProcessor {
  extractTextFromImage(
    buffer: Buffer,
    extension: SupportedExtension
  ): Promise<OcrResult>;
}

/**
 * Default local OCR extension point.
 * Image OCR / visual question answering is not implemented in local mode.
 * Replace or extend this class with Amazon Textract, Bedrock multimodal, or Tesseract.
 */
export class NoopImageOcrProcessor implements ImageOcrProcessor {
  async extractTextFromImage(
    _buffer: Buffer,
    extension: SupportedExtension
  ): Promise<OcrResult> {
    return {
      supported: false,
      text: "",
      note: `Image file (.${extension}) stored successfully. OCR and visual question answering are not enabled in local mode; configure an ImageOcrProcessor (e.g., Amazon Textract or multimodal Bedrock) to index image text.`,
    };
  }
}
