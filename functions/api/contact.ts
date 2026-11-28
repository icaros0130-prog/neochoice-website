import handler from '../../worker/src/index';

export const onRequest: PagesFunction<{
  RESEND_API_KEY: string;
  ALLOWED_ORIGIN: string;
  NOTIFICATION_TO: string;
  NOTIFICATION_FROM: string;
  CONTACT_LIMITER: RateLimit;
}> = async (context) => handler.fetch(context.request, context.env);
