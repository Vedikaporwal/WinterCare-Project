import { env } from '../config/env.js';
import { MemoryRepo } from './memoryRepo.js';
import { DynamoRepo } from './dynamoRepo.js';

export const repo = env.dbMode === 'dynamodb' ? new DynamoRepo() : new MemoryRepo(process.env.LOCAL_DB_FILE === '' ? null : process.env.LOCAL_DB_FILE);
export { ConditionFailed } from './memoryRepo.js';
