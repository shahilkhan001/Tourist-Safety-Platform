import {
  createHash,
} from 'node:crypto';
import {
  MAX_VOICE_INCIDENT_MEDIA_BYTES,
  parseVoiceAudioMetadataWithMusicMetadata,
  VoiceIncidentMediaValidationErrorCode,
  VoiceIncidentMediaValidator,
  type ParseVoiceAudioMetadata,
} from './voice-incident-media.validator';

describe('VoiceIncidentMediaValidator', () => {
  function createParser(
    format: {
      container?: string;
      duration?: number;
      codec?: string;
      numberOfChannels?: number;
      sampleRate?: number;
    },
  ) {
    return jest.fn(
      async () => ({
        format,
      }),
    ) as jest.MockedFunction<
      ParseVoiceAudioMetadata
    >;
  }

  it('accepts WebM audio and derives trusted metadata from the bytes', async () => {
    const bytes =
      new Uint8Array([1, 2, 3, 4]);

    const parser = createParser({
      container: 'EBML/webm',
      duration: 1.234,
      codec: 'Opus',
      numberOfChannels: 1,
      sampleRate: 48000,
    });

    const validator =
      new VoiceIncidentMediaValidator(
        parser,
      );

    await expect(
      validator.validate(
        bytes,
        'audio/webm',
      ),
    ).resolves.toEqual({
      mimeType: 'audio/webm',
      sizeBytes: 4,
      durationMs: 1234,
      contentSha256:
        createHash('sha256')
          .update(bytes)
          .digest('hex'),
      fileExtension: 'webm',
    });
  });

  it('accepts an Ogg audio container', async () => {
    const validator =
      new VoiceIncidentMediaValidator(
        createParser({
          container: 'Ogg',
          duration: 2,
          codec: 'Opus',
          numberOfChannels: 2,
        }),
      );

    await expect(
      validator.validate(
        new Uint8Array([1]),
        'audio/ogg',
      ),
    ).resolves.toMatchObject({
      mimeType: 'audio/ogg',
      durationMs: 2000,
      fileExtension: 'ogg',
    });
  });

  it('accepts an MP4-family audio container', async () => {
    const validator =
      new VoiceIncidentMediaValidator(
        createParser({
          container:
            'M4A/isom/iso2/mp41',
          duration: 3,
          codec: 'AAC',
          sampleRate: 44100,
        }),
      );

    await expect(
      validator.validate(
        new Uint8Array([1]),
        'audio/mp4',
      ),
    ).resolves.toMatchObject({
      mimeType: 'audio/mp4',
      durationMs: 3000,
      fileExtension: 'm4a',
    });
  });

  it('normalizes MIME parameters before validation', async () => {
    const validator =
      new VoiceIncidentMediaValidator(
        createParser({
          container: 'EBML/webm',
          duration: 1,
          numberOfChannels: 1,
        }),
      );

    await expect(
      validator.validate(
        new Uint8Array([1]),
        ' Audio/WebM; codecs=opus ',
      ),
    ).resolves.toMatchObject({
      mimeType: 'audio/webm',
    });
  });

  it('rejects an empty recording before parsing', async () => {
    const parser =
      createParser({
        container: 'EBML/webm',
        duration: 1,
        numberOfChannels: 1,
      });

    const validator =
      new VoiceIncidentMediaValidator(
        parser,
      );

    await expect(
      validator.validate(
        new Uint8Array(),
        'audio/webm',
      ),
    ).rejects.toMatchObject({
      code:
        VoiceIncidentMediaValidationErrorCode.EMPTY_FILE,
    });

    expect(parser).not.toHaveBeenCalled();
  });

  it('rejects a recording over 5 MiB before parsing', async () => {
    const parser =
      createParser({
        container: 'EBML/webm',
        duration: 1,
        numberOfChannels: 1,
      });

    const validator =
      new VoiceIncidentMediaValidator(
        parser,
      );

    await expect(
      validator.validate(
        new Uint8Array(
          MAX_VOICE_INCIDENT_MEDIA_BYTES +
            1,
        ),
        'audio/webm',
      ),
    ).rejects.toMatchObject({
      code:
        VoiceIncidentMediaValidationErrorCode.FILE_TOO_LARGE,
    });

    expect(parser).not.toHaveBeenCalled();
  });

  it('rejects an unsupported declared MIME type before parsing', async () => {
    const parser =
      createParser({
        container: 'EBML/webm',
        duration: 1,
        numberOfChannels: 1,
      });

    const validator =
      new VoiceIncidentMediaValidator(
        parser,
      );

    await expect(
      validator.validate(
        new Uint8Array([1]),
        'audio/mpeg',
      ),
    ).rejects.toMatchObject({
      code:
        VoiceIncidentMediaValidationErrorCode.UNSUPPORTED_MIME_TYPE,
    });

    expect(parser).not.toHaveBeenCalled();
  });

  it('rejects malformed bytes when the parser fails', async () => {
    const parser = jest.fn(
      async () => {
        throw new Error(
          'parser-specific detail',
        );
      },
    ) as jest.MockedFunction<
      ParseVoiceAudioMetadata
    >;

    const validator =
      new VoiceIncidentMediaValidator(
        parser,
      );

    await expect(
      validator.validate(
        new Uint8Array([1, 2]),
        'audio/webm',
      ),
    ).rejects.toMatchObject({
      code:
        VoiceIncidentMediaValidationErrorCode.INVALID_AUDIO,
      message:
        'Invalid incident voice recording.',
    });
  });

  it('rejects a MIME type that does not match the parsed container', async () => {
    const validator =
      new VoiceIncidentMediaValidator(
        createParser({
          container: 'Ogg',
          duration: 1,
          numberOfChannels: 1,
        }),
      );

    await expect(
      validator.validate(
        new Uint8Array([1]),
        'audio/webm',
      ),
    ).rejects.toMatchObject({
      code:
        VoiceIncidentMediaValidationErrorCode.MIME_CONTENT_MISMATCH,
    });
  });

  it('rejects a container without parsed audio-stream characteristics', async () => {
    const validator =
      new VoiceIncidentMediaValidator(
        createParser({
          container:
            'isom/iso2/mp41',
          duration: 1,
        }),
      );

    await expect(
      validator.validate(
        new Uint8Array([1]),
        'audio/mp4',
      ),
    ).rejects.toMatchObject({
      code:
        VoiceIncidentMediaValidationErrorCode.INVALID_AUDIO,
    });
  });

  it('rejects a recording whose duration cannot be established', async () => {
    const validator =
      new VoiceIncidentMediaValidator(
        createParser({
          container: 'Ogg',
          numberOfChannels: 1,
        }),
      );

    await expect(
      validator.validate(
        new Uint8Array([1]),
        'audio/ogg',
      ),
    ).rejects.toMatchObject({
      code:
        VoiceIncidentMediaValidationErrorCode.DURATION_UNAVAILABLE,
    });
  });

  it('rejects a recording longer than 60 seconds', async () => {
    const validator =
      new VoiceIncidentMediaValidator(
        createParser({
          container: 'EBML/webm',
          duration: 60.001,
          numberOfChannels: 1,
        }),
      );

    await expect(
      validator.validate(
        new Uint8Array([1]),
        'audio/webm',
      ),
    ).rejects.toMatchObject({
      code:
        VoiceIncidentMediaValidationErrorCode.DURATION_TOO_LONG,
    });
  });

  it('accepts an exact 60-second recording', async () => {
    const validator =
      new VoiceIncidentMediaValidator(
        createParser({
          container: 'EBML/webm',
          duration: 60,
          numberOfChannels: 1,
        }),
      );

    await expect(
      validator.validate(
        new Uint8Array([1]),
        'audio/webm',
      ),
    ).resolves.toMatchObject({
      durationMs: 60000,
    });
  });

  it('parses real WebM Opus bytes through the production metadata loader', async () => {
    const fixtureBase64 =
      'GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwEAAAAAAAJLEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggFATbuMU6uEHFO7a1OsggI17AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuNy4xMDNXQYxMYXZmNjEuNy4xMDNEiYhAagAAAAAAABZUrmvlrgEAAAAAAABc14EBc8WIbxUU63SD9+mcgQAitZyDdW5kiIEAhoZBX09QVVNWqoNjLqBWu4QExLQAg4EC4ZGfgQG1iEDncAAAAAAAYmSBEGOik09wdXNIZWFkAQE4AYC7AAAAAAASVMNn/HNzn2PAgGfImUWjh0VOQ09ERVJEh4xMYXZmNjEuNy4xMDNzc9djwItjxYhvFRTrdIP36WfIokWjh0VOQ09ERVJEh5VMYXZjNjEuMTkuMTAxIGxpYm9wdXNnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAwLjIwODAwMDAwMAAfQ7Z17+eBAKOHgQAAgPj//qOHgQAVgPj//qOHgQApgPj//qOHgQA9gPj//qOHgQBRgPj//qOHgQBlgPj//qOHgQB5gPj//qOHgQCNgPj//qOHgQChgPj//qOHgQC1gPj//qCQoYeBAMkA+P/+daKEAM3+YBxTu2uRu4+zgQC3iveBAfGCAcHwgQM=';

    const bytes =
      Buffer.from(
        fixtureBase64,
        'base64',
      );

    const metadata =
      await parseVoiceAudioMetadataWithMusicMetadata(
        bytes,
      );

    expect(metadata.format)
      .toMatchObject({
        container:
          'EBML/webm',
        codec: 'OPUS',
        numberOfChannels: 1,
        sampleRate: 48000,
      });
  });

});
