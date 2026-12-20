// AWS Lambda entry point: the same Express app, wrapped for API Gateway / Lambda Function URL.
// Deploy with DB_MODE=dynamodb, JWT_SECRET and SNS_TOPIC_ARN set as Lambda environment variables.
import serverless from 'serverless-http';
import { createApp } from './app.js';

export const handler = serverless(createApp());
