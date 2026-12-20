// AMAZON DYNAMODB repository (AWS SDK v3). Used when DB_MODE=dynamodb.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand, DeleteCommand, QueryCommand, ScanCommand,
} from '@aws-sdk/lib-dynamodb';
import { env } from '../config/env.js';
import { indexName } from './schema.js';
import { ConditionFailed } from './memoryRepo.js';
import { conflict } from '../utils/errors.js';

export class DynamoRepo {
  constructor() {
    this.mode = 'dynamodb';
    const client = new DynamoDBClient({ region: env.region, endpoint: env.dynamoEndpoint });
    this.doc = DynamoDBDocumentClient.from(client, { marshallOptions: { removeUndefinedValues: true } });
  }
  t(table) { return `${env.tablePrefix}${table}`; }
  async create(table, item) {
    try {
      await this.doc.send(new PutCommand({ TableName: this.t(table), Item: item, ConditionExpression: 'attribute_not_exists(id)' }));
      return item;
    } catch (e) {
      if (e.name === 'ConditionalCheckFailedException') throw conflict('Record already exists');
      throw e;
    }
  }
  async get(table, id) {
    const r = await this.doc.send(new GetCommand({ TableName: this.t(table), Key: { id } }));
    return r.Item || null;
  }
  async update(table, id, patch, { ifEquals = {} } = {}) {
    const names = {}; const values = {}; const sets = []; const conds = ['attribute_exists(id)'];
    Object.entries(patch).forEach(([k, v], i) => { names[`#p${i}`] = k; values[`:p${i}`] = v; sets.push(`#p${i} = :p${i}`); });
    Object.entries(ifEquals).forEach(([k, v], i) => { names[`#c${i}`] = k; values[`:c${i}`] = v; conds.push(`#c${i} = :c${i}`); });
    try {
      const r = await this.doc.send(new UpdateCommand({
        TableName: this.t(table), Key: { id }, UpdateExpression: `SET ${sets.join(', ')}`,
        ConditionExpression: conds.join(' AND '), ExpressionAttributeNames: names, ExpressionAttributeValues: values, ReturnValues: 'ALL_NEW',
      }));
      return r.Attributes;
    } catch (e) {
      if (e.name === 'ConditionalCheckFailedException') throw new ConditionFailed(e.message);
      throw e;
    }
  }
  async delete(table, id) { await this.doc.send(new DeleteCommand({ TableName: this.t(table), Key: { id } })); }
  async queryBy(table, field, value) {
    const items = []; let key;
    do {
      const r = await this.doc.send(new QueryCommand({
        TableName: this.t(table), IndexName: indexName(field), KeyConditionExpression: '#f = :v',
        ExpressionAttributeNames: { '#f': field }, ExpressionAttributeValues: { ':v': value }, ScanIndexForward: false, ExclusiveStartKey: key,
      }));
      items.push(...(r.Items || [])); key = r.LastEvaluatedKey;
    } while (key);
    return items;
  }
  // Scan is used ONLY by admin overview/management screens.
  async scan(table) {
    const items = []; let key;
    do {
      const r = await this.doc.send(new ScanCommand({ TableName: this.t(table), ExclusiveStartKey: key }));
      items.push(...(r.Items || [])); key = r.LastEvaluatedKey;
    } while (key);
    return items;
  }
  async reset() { throw new Error('reset() is only available in local mode'); }
}
