# WhatsApp Setup Guide

BirthdayWisher separates **Personal WhatsApp** and **WhatsApp Business Cloud API**.

## Option A: Personal WhatsApp (No Meta Credentials Required)
1. Go to **WhatsApp** in the Web or Android app and connect a **Personal** account.
2. On a contact's birthday, BirthdayWisher generates a prefilled `https://wa.me/<phone>?text=...` link.
3. Open the link, review the message in WhatsApp, and tap **Send**.
4. Selecting `automatic` mode for a Personal WhatsApp contact automatically converts to `manual_reminder`—unofficial WhatsApp Web automation is never used.

## Option B: Official Meta WhatsApp Business Cloud API
1. Create a Meta Developer App and add the **WhatsApp** product.
2. Obtain `META_APP_ID`, `META_APP_SECRET`, `META_ACCESS_TOKEN`, `META_PHONE_NUMBER_ID`, and `META_WABA_ID`.
3. Set `META_WEBHOOK_VERIFY_TOKEN` and configure the Meta webhook URL to `https://<your-api-domain>/api/v1/webhooks/whatsapp` subscribed to `messages`.
4. Connect your Business account in BirthdayWisher, sync approved templates, and map local templates to `APPROVED` Meta templates.
5. Only contacts with `consentStatus: opted_in` and `APPROVED` templates can be dispatched via the Cloud API.
