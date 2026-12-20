// Generates template.yaml (AWS SAM) from the same schema the code uses, so tables/indexes never drift.
import fs from 'node:fs';
import { TABLES, indexName } from '../src/repositories/schema.js';

const res = {};
for (const [t, gsis] of Object.entries(TABLES)) {
  res[`${t[0].toUpperCase()}${t.slice(1)}Table`] = {
    Type: 'AWS::DynamoDB::Table',
    Properties: {
      TableName: { 'Fn::Sub': `\${Prefix}${t}` }, BillingMode: 'PAY_PER_REQUEST',
      AttributeDefinitions: [{ AttributeName: 'id', AttributeType: 'S' }, { AttributeName: 'createdAt', AttributeType: 'S' }, ...gsis.map((g) => ({ AttributeName: g, AttributeType: 'S' }))],
      KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
      GlobalSecondaryIndexes: gsis.map((g) => ({ IndexName: indexName(g), KeySchema: [{ AttributeName: g, KeyType: 'HASH' }, { AttributeName: 'createdAt', KeyType: 'RANGE' }], Projection: { ProjectionType: 'ALL' } })),
    },
  };
}
res.NotificationsTopic = { Type: 'AWS::SNS::Topic', Properties: { TopicName: { 'Fn::Sub': '${Prefix}notifications' } } };
res.ApiFunction = {
  Type: 'AWS::Serverless::Function',
  Properties: {
    CodeUri: '.', Handler: 'src/lambda.handler', Runtime: 'nodejs20.x', Timeout: 15, MemorySize: 512,
    Environment: { Variables: { NODE_ENV: 'production', DB_MODE: 'dynamodb', DYNAMO_TABLE_PREFIX: { Ref: 'Prefix' }, JWT_SECRET: { Ref: 'JwtSecret' }, CORS_ORIGINS: { Ref: 'CorsOrigins' }, SNS_TOPIC_ARN: { Ref: 'NotificationsTopic' } } },
    Policies: [
      { DynamoDBCrudPolicy: { TableName: { 'Fn::Sub': '${Prefix}*' } } },
      { Statement: [{ Effect: 'Allow', Action: 'dynamodb:Query', Resource: { 'Fn::Sub': 'arn:aws:dynamodb:${AWS::Region}:${AWS::AccountId}:table/${Prefix}*/index/*' } }] },
      { SNSPublishMessagePolicy: { TopicName: { 'Fn::GetAtt': ['NotificationsTopic', 'TopicName'] } } },
    ],
    Events: { Api: { Type: 'HttpApi', Properties: { Path: '/{proxy+}', Method: 'ANY' } } },
  },
};
const tpl = {
  AWSTemplateFormatVersion: '2010-09-09', Transform: 'AWS::Serverless-2016-10-31',
  Description: 'WinterCare backend: Lambda (Express via serverless-http) + HTTP API + DynamoDB + SNS',
  Parameters: { Prefix: { Type: 'String', Default: 'wintercare-' }, JwtSecret: { Type: 'String', NoEcho: true, MinLength: 32 }, CorsOrigins: { Type: 'String', Description: 'Your Amplify URL, e.g. https://main.xxxx.amplifyapp.com' } },
  Resources: res,
  Outputs: { ApiUrl: { Value: { 'Fn::Sub': 'https://${ServerlessHttpApi}.execute-api.${AWS::Region}.amazonaws.com/api' }, Description: 'Set as VITE_API_URL in Amplify' }, TopicArn: { Value: { Ref: 'NotificationsTopic' } } },
};
fs.writeFileSync('template.yaml', JSON.stringify(tpl, null, 2)); // JSON is valid YAML, which SAM accepts
console.log(`template.yaml written (${Object.keys(TABLES).length} tables)`);
