// Notifications: always stored in the `notifications` table (in-app inbox). If SNS_TOPIC_ARN is set,
// a PII-free message is also published to Amazon SNS. Without it the channel is recorded as "local" - never "sns".
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';
import { env } from '../config/env.js';
import { repo } from '../repositories/index.js';
import { newId, now } from '../utils/id.js';

let sns;
const getSns = () => (sns ||= new SNSClient({ region: env.region }));

export const snsEnabled = () => Boolean(env.snsTopicArn);

/**
 * @param {string|null} userId  in-app recipient (null = organization broadcast, stored per org user by caller)
 * @param {string} event        e.g. request.created
 * @param {string} message      MUST NOT contain names, phone numbers or exact addresses
 */
export async function notify(userId, event, message, refId) {
  let channel = 'local';
  if (snsEnabled()) {
    try {
      await getSns().send(new PublishCommand({
        TopicArn: env.snsTopicArn, Subject: 'WinterCare update', Message: message,
        MessageAttributes: { event: { DataType: 'String', StringValue: event }, ...(userId ? { recipientId: { DataType: 'String', StringValue: userId } } : {}) },
      }));
      channel = 'sns';
    } catch (e) {
      console.error('SNS publish failed, kept in-app only:', e.name);
      channel = 'local (sns failed)';
    }
  }
  if (!userId) return;
  await repo.create('notifications', { id: newId('ntf'), createdAt: now(), userId, event, message, refId, read: false, channel });
}

export async function notifyMany(userIds, event, message, refId) {
  await Promise.all(userIds.map((u) => notify(u, event, message, refId)));
}
