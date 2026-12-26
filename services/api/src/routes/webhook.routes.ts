import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { env } from '../config/env.js';
import { MessageLogModel } from '../models/MessageLog.model.js';
import { NotificationModel } from '../models/Notification.model.js';
import { ScheduledMessageModel } from '../models/ScheduledMessage.model.js';
import { WebhookEventModel } from '../models/WebhookEvent.model.js';
import { AppError } from '../utils/errors.js';

export const webhookRouter: Router = Router();

function verifyMetaSignature(rawBody: Buffer | undefined, signatureHeader: string | undefined): boolean {
  if (!env.META_APP_SECRET || !rawBody || !signatureHeader) {
    return false;
  }
  const expected =
    'sha256=' + crypto.createHmac('sha256', env.META_APP_SECRET).update(rawBody).digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(signatureHeader, 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

webhookRouter.get('/whatsapp', (req: Request, res: Response, next: NextFunction) => {
  try {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (!env.META_WEBHOOK_VERIFY_TOKEN) {
      throw new AppError(503, 'WEBHOOK_NOT_CONFIGURED', 'META_WEBHOOK_VERIFY_TOKEN is not set');
    }

    if (mode === 'subscribe' && token === env.META_WEBHOOK_VERIFY_TOKEN && challenge) {
      res.status(200).send(String(challenge));
      return;
    }

    res.status(403).json({
      success: false,
      error: { code: 'VERIFICATION_FAILED', message: 'Invalid webhook verify token' },
    });
  } catch (err) {
    next(err);
  }
});

webhookRouter.post('/whatsapp', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const signatureHeader = req.headers['x-hub-signature-256'] as string | undefined;
    const signatureValid = verifyMetaSignature(req.rawBody, signatureHeader);

    if (!signatureValid) {
      await WebhookEventModel.create({
        provider: 'meta_whatsapp',
        eventType: 'status_update',
        signatureValid: false,
      });
      res.status(401).json({
        success: false,
        error: { code: 'INVALID_SIGNATURE', message: 'Invalid X-Hub-Signature-256' },
      });
      return;
    }

    const body = req.body as {
      entry?: Array<{
        changes?: Array<{
          value?: {
            statuses?: Array<{
              id: string;
              status: 'sent' | 'delivered' | 'read' | 'failed';
              errors?: Array<{ title?: string; message?: string }>;
            }>;
          };
        }>;
      }>;
    };

    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        for (const st of change.value?.statuses ?? []) {
          await WebhookEventModel.create({
            provider: 'meta_whatsapp',
            eventType: 'message_status',
            providerMessageId: st.id,
            status: st.status,
            signatureValid: true,
          });

          const msg = await ScheduledMessageModel.findOne({ providerMessageId: st.id });
          if (!msg) continue;

          if (st.status === 'sent') {
            msg.status = 'sent';
            msg.sentAt = new Date();
          } else if (st.status === 'delivered') {
            msg.status = 'delivered';
            msg.deliveredAt = new Date();
          } else if (st.status === 'read') {
            msg.status = 'read';
            msg.readAt = new Date();
          } else if (st.status === 'failed') {
            msg.status = 'failed';
            msg.failureReason =
              st.errors?.[0]?.title || st.errors?.[0]?.message || 'Meta delivery failure';
            await NotificationModel.create({
              userId: msg.userId,
              type: 'message_failed',
              title: 'WhatsApp message delivery failed',
              body: msg.failureReason,
            });
          }

          await msg.save();
          await MessageLogModel.create({
            userId: msg.userId,
            scheduledMessageId: msg._id,
            contactId: msg.contactId,
            event: st.status,
            details: `Webhook status update: ${st.status}`,
          });
        }
      }
    }

    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
});
