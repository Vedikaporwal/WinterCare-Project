import 'dotenv/config';

const isProd = process.env.NODE_ENV === 'production';
if (isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.startsWith('change-me'))) {
  throw new Error('JWT_SECRET must be set to a strong value in production');
}

export const env = {
  isProd,
  port: Number(process.env.PORT || 5000),
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map((s) => s.trim()),
  jwtSecret: process.env.JWT_SECRET || 'dev-only-insecure-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  dbMode: (process.env.DB_MODE || 'local').toLowerCase(),
  region: process.env.AWS_REGION || 'ap-south-1',
  tablePrefix: process.env.DYNAMO_TABLE_PREFIX || 'wintercare-',
  dynamoEndpoint: process.env.DYNAMODB_ENDPOINT || undefined,
  snsTopicArn: process.env.SNS_TOPIC_ARN || '',
  authRateLimit: Number(process.env.AUTH_RATE_LIMIT || 30),
  requestRateLimit: Number(process.env.REQUEST_RATE_LIMIT || 20),
};
