import { validateEnvironment } from './environment';

describe('validateEnvironment', () => {
  it('uses safe defaults when values are not provided', () => {
    expect(validateEnvironment({})).toEqual({
      NODE_ENV: 'development',
      PORT: 3001,
    });
  });

  it('coerces a valid string port to a number', () => {
    expect(
      validateEnvironment({
        NODE_ENV: 'production',
        PORT: '8080',
      }),
    ).toEqual({
      NODE_ENV: 'production',
      PORT: 8080,
    });
  });

  it('rejects an invalid NODE_ENV value', () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'invalid',
        PORT: '3001',
      }),
    ).toThrow('Invalid environment configuration');
  });

  it('rejects a port outside the valid TCP range', () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'development',
        PORT: '70000',
      }),
    ).toThrow('Invalid environment configuration');
  });
});
