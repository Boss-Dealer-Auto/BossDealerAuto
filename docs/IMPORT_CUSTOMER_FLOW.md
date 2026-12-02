# Customer import journey

## Screens

1. `/import`: introduction, customer sign-in, vehicle brief, budget and preferences, review, confirmation.
2. `/account#imports`: list of import enquiries tied to the signed-in customer.
3. `/account/imports/:reference`: private brief and dated status changes. The reference is a convenience; customers can reopen any of their requests from the account list.

The interface uses the same navy, blue and yellow palette and shared public navbar/footer as the Buy and Sell journeys. It uses a short guided brief and clear progress states inspired by marketplace browsing and account tracking. This is an enquiry, not a checkout: the interface does not claim live availability, prices, shipping dates or payment collection.

The public shell keys route content by pathname. Leaving `/import` and returning starts a new blank brief and clears the prior confirmation, while the saved request remains accessible through the customer account.

## API

- `POST /api/v1/customer/imports`: customer session required; validated vehicle and budget fields, customer name/phone/email taken from the verified account. Returns reference and initial status. Limits: 10 per IP per hour and 5 per customer per day.
- `GET /api/v1/customer/imports/:reference`: customer session required; owned requests only. Returns the brief, current status and dated status changes. Assignment data and staff notes stay private.
- `GET /api/v1/customer/dashboard`: existing account view lists a customer's import references; each opens its own detail screen.

This uses the existing `ImportRequest.customerId` field from the customer account migration. Applying that migration remains necessary for a live database. Email delivery for account sign-in must also be configured.
