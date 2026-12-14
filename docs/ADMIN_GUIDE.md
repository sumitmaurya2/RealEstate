# Business Owner and Admin Guide

## Workspace setup

1. Sign in through `/auth/login` using the invited owner/admin account.
2. Complete Business Profile, contact details, office hours, branding and website content.
3. Configure tenant timezone, business contact channels and public website settings.
4. Review Privacy Policy and Terms drafts with qualified counsel before publishing the website to the public.
5. Invite managers and agents from Team. Only the business owner can grant the Business Admin role.

## Property operations

- Create a property as a draft, add accurate specifications and verify the location and price.
- Assign the responsible agent from the active workspace roster.
- Upload genuine property photos through the image manager; choose a cover image and order the gallery.
- Publish only after the listing is verified and its status is Available. Sold, rented, archived and unavailable listings should not appear as available inventory.
- Review property enquiries and connect the appropriate lead/agent during CRM operations.

## CRM and sales operations

- Review new leads, check possible duplicate phone records and resolve duplicates manually; do not merge without verifying the customer identity and history.
- Assign leads to the appropriate agent and keep the pipeline stage current.
- Record calls, customer messages, notes and property interests in the lead timeline.
- Create follow-up tasks with a due date/time in the workspace timezone.
- Confirm site visits with the customer and assigned agent; keep requested, scheduled and confirmed states distinct.
- Use exports only for a legitimate business purpose and store downloaded customer data securely.

## Automation and communications

- Keep email and WhatsApp integrations disabled until provider credentials, sender identity, templates and webhook configuration have been tested.
- Enable only approved utility templates for transactional notifications; customer consent and opt-out status must be respected.
- Provider API acceptance is not proof of delivery. Review communication logs and provider delivery webhooks.
- Keep the cron secret private and verify the scheduled worker is healthy.

## AI assistant

- The assistant is disabled by default. Enable only after the provider key/model are configured and verified.
- Add concise, accurate FAQs and knowledge-base entries. Publish only facts the business can stand behind.
- Inspect conversation handovers and correct knowledge when the assistant repeatedly cannot answer a question.
- Do not configure the assistant to invent prices, availability, amenities or policy answers. Human follow-up is preferable when records are incomplete.
- Visitor contact details are captured into CRM only with explicit in-chat consent.

## People and permissions

- Use the least privileged role suitable for each person.
- Deactivate staff who leave the business promptly and reassign their open leads/tasks/visits.
- Do not share login credentials or export files through public links.
- Review the audit log periodically and investigate unexpected role, configuration, property or customer-record changes.


## Privacy requests

Business owners, business admins and managers can review public privacy requests at **Admin → Privacy requests**. Select a workflow status, record the identity verification method and tick the verification confirmation before marking a request fulfilled or rejected. Keep the resolution note concise and avoid unnecessary sensitive details. This screen records workflow and audit metadata; authorized staff must perform any data export, correction or deletion through the approved operational process.

## Custom domain

Business owners and admins can create a TXT proof request in **Admin → Website settings**. Add the displayed TXT record exactly, then use **Verify DNS ownership**. Domain ownership verification does not itself configure the hosting provider, DNS traffic records, TLS or Supabase Auth redirect URLs.
