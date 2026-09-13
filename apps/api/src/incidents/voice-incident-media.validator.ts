import {
  Inject,
  Injectable,
} from '@nestjs/common';
import {
  createHash,
} from 'node:crypto';

export const MAX_VOICE_INCIDENT_MEDIA_BYTES =
  5 * 1024 * 1024;

export const MAX_VOICE_INCIDENT_DURATION_SECONDS =
  60;

export const ALLOWED_VOICE_INCIDENT_MIME_TYPES =
  [
    'audio/webm',
    'audio/ogg',
    'audio/mp4',
  ] as const;

export type VoiceIncidentMimeType =
  (typeof ALLOWED_VOICE_INCIDENT_MIME_TYPES)[number];

export enum VoiceIncidentMediaValidationErrorCode {
  EMPTY_FILE = 'EMPTY_FILE',
  FILE_TOO_LARGE = 'FILE_TOO_LARGE',
  UNSUPPORTED_MIME_TYPE = 'UNSUPPORTED_MIME_TYPE',
  INVALID_AUDIO = 'INVALID_AUDIO',
  MIME_CONTENT_MISMATCH = 'MIME_CONTENT_MISMATCH',
  DURATION_UNAVAILABLE = 'DURATION_UNAVAILABLE',
  DURATION_TOO_LONG = 'DURATION_TOO_LONG',
}

export class VoiceIncidentMediaValidationError
  extends Error
{
  constructor(
    public readonly code:
      VoiceIncidentMediaValidationErrorCode,
    options?: ErrorOptions,
  ) {
    super(
      'Invalid incident voice recording.',
      options,
    );
    this.name =
      'VoiceIncidentMediaValidationError';
  }
}

interface ParsedAudioFormat {
  container?: string;
  duration?: number;
  codec?: string;
  numberOfChannels?: number;
  sampleRate?: number;
}

interface ParsedAudioMetadata {
  format: ParsedAudioFormat;
}

export type ParseVoiceAudioMetadata = (
  bytes: Uint8Array,
) => Promise<ParsedAudioMetadata>;

export interface ValidatedVoiceIncidentMedia {
  mimeType: VoiceIncidentMimeType;
  sizeBytes: number;
  durationMs: number;
  contentSha256: string;
  fileExtension: 'webm' | 'ogg' | 'm4a';
}

const mp4FamilyBrands = new Set([
  'isom',
  'iso2',
  'mp41',
  'mp42',
  'm4a',
  'm4b',
  'm4p',
]);

export const VOICE_AUDIO_METADATA_PARSER =
  Symbol('VOICE_AUDIO_METADATA_PARSER');

export const parseVoiceAudioMetadataWithMusicMetadata:
  ParseVoiceAudioMetadata =
  async (
    bytes: Uint8Array,
  ): Promise<ParsedAudioMetadata> => {
    const {
      parseBuffer,
    } = await import('music-metadata');

    return parseBuffer(
      bytes,
      undefined,
      {
        duration: true,
      },
    );
  };

@Injectable()
export class VoiceIncidentMediaValidator {
  constructor(
    @Inject(VOICE_AUDIO_METADATA_PARSER)
    private readonly parseMetadata:
      ParseVoiceAudioMetadata,
  ) {}

  async validate(
    bytes: Uint8Array,
    declaredMimeType: string,
  ): Promise<ValidatedVoiceIncidentMedia> {
    if (bytes.byteLength === 0) {
      throw new VoiceIncidentMediaValidationError(
        VoiceIncidentMediaValidationErrorCode.EMPTY_FILE,
      );
    }

    if (
      bytes.byteLength >
      MAX_VOICE_INCIDENT_MEDIA_BYTES
    ) {
      throw new VoiceIncidentMediaValidationError(
        VoiceIncidentMediaValidationErrorCode.FILE_TOO_LARGE,
      );
    }

    const mimeType =
      this.normalizeMimeType(
        declaredMimeType,
      );

    let metadata: ParsedAudioMetadata;

    try {
      metadata =
        await this.parseMetadata(bytes);
    } catch (error) {
      throw new VoiceIncidentMediaValidationError(
        VoiceIncidentMediaValidationErrorCode.INVALID_AUDIO,
        { cause: error },
      );
    }

    const container =
      metadata.format.container?.trim() ?? '';

    if (
      !this.containerMatchesMimeType(
        container,
        mimeType,
      )
    ) {
      throw new VoiceIncidentMediaValidationError(
        VoiceIncidentMediaValidationErrorCode.MIME_CONTENT_MISMATCH,
      );
    }

    if (
      !this.hasAudioStream(
        metadata.format,
      )
    ) {
      throw new VoiceIncidentMediaValidationError(
        VoiceIncidentMediaValidationErrorCode.INVALID_AUDIO,
      );
    }

    const duration =
      metadata.format.duration;

    if (
      typeof duration !== 'number' ||
      !Number.isFinite(duration) ||
      duration <= 0
    ) {
      throw new VoiceIncidentMediaValidationError(
        VoiceIncidentMediaValidationErrorCode.DURATION_UNAVAILABLE,
      );
    }

    if (
      duration >
      MAX_VOICE_INCIDENT_DURATION_SECONDS
    ) {
      throw new VoiceIncidentMediaValidationError(
        VoiceIncidentMediaValidationErrorCode.DURATION_TOO_LONG,
      );
    }

    return {
      mimeType,
      sizeBytes: bytes.byteLength,
      durationMs: Math.max(
        1,
        Math.round(duration * 1000),
      ),
      contentSha256:
        createHash('sha256')
          .update(bytes)
          .digest('hex'),
      fileExtension:
        this.fileExtensionForMimeType(
          mimeType,
        ),
    };
  }

  private normalizeMimeType(
    declaredMimeType: string,
  ): VoiceIncidentMimeType {
    const mimeType =
      declaredMimeType
        .split(';', 1)[0]
        ?.trim()
        .toLowerCase() ?? '';

    if (
      !ALLOWED_VOICE_INCIDENT_MIME_TYPES
        .includes(
          mimeType as VoiceIncidentMimeType,
        )
    ) {
      throw new VoiceIncidentMediaValidationError(
        VoiceIncidentMediaValidationErrorCode.UNSUPPORTED_MIME_TYPE,
      );
    }

    return mimeType as VoiceIncidentMimeType;
  }

  private containerMatchesMimeType(
    container: string,
    mimeType: VoiceIncidentMimeType,
  ): boolean {
    const normalizedContainer =
      container.toLowerCase();

    switch (mimeType) {
      case 'audio/webm':
        return normalizedContainer ===
          'ebml/webm';

      case 'audio/ogg':
        return normalizedContainer ===
          'ogg';

      case 'audio/mp4': {
        const brands =
          normalizedContainer
            .split('/')
            .filter(Boolean);

        return brands.some((brand) =>
          mp4FamilyBrands.has(brand),
        );
      }
    }
  }

  private hasAudioStream(
    format: ParsedAudioFormat,
  ): boolean {
    return (
      (
        typeof format.numberOfChannels ===
          'number' &&
        Number.isFinite(
          format.numberOfChannels,
        ) &&
        format.numberOfChannels > 0
      ) ||
      (
        typeof format.sampleRate ===
          'number' &&
        Number.isFinite(
          format.sampleRate,
        ) &&
        format.sampleRate > 0
      )
    );
  }

  private fileExtensionForMimeType(
    mimeType: VoiceIncidentMimeType,
  ): 'webm' | 'ogg' | 'm4a' {
    switch (mimeType) {
      case 'audio/webm':
        return 'webm';
      case 'audio/ogg':
        return 'ogg';
      case 'audio/mp4':
        return 'm4a';
    }
  }
}
