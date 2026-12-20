// Creates the DynamoDB tables + GSIs. Run once per AWS account/region: `npm run create-tables`
import { DynamoDBClient, CreateTableCommand, ListTablesCommand } from '@aws-sdk/client-dynamodb';
import { env } from '../src/config/env.js';
import { TABLES, indexName } from '../src/repositories/schema.js';

const client = new DynamoDBClient({ region: env.region, endpoint: env.dynamoEndpoint });
const existing = new Set((await client.send(new ListTablesCommand({}))).TableNames);
for (const [table, gsis] of Object.entries(TABLES)) {
  const name = `${env.tablePrefix}${table}`;
  if (existing.has(name)) { console.log(`exists  ${name}`); continue; }
  const attrs = [{ AttributeName: 'id', AttributeType: 'S' }, { AttributeName: 'createdAt', AttributeType: 'S' },
    ...gsis.map((g) => ({ AttributeName: g, AttributeType: 'S' }))];
  await client.send(new CreateTableCommand({
    TableName: name, BillingMode: 'PAY_PER_REQUEST', AttributeDefinitions: attrs,
    KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
    GlobalSecondaryIndexes: gsis.map((g) => ({
      IndexName: indexName(g), Projection: { ProjectionType: 'ALL' },
      KeySchema: [{ AttributeName: g, KeyType: 'HASH' }, { AttributeName: 'createdAt', KeyType: 'RANGE' }],
    })),
  }));
  console.log(`created ${name}`);
}
