# Public Blog design

The public journal uses the Boss Dealer navy, blue and yellow palette. Its reading flow follows a clear marketplace pattern: search or choose a topic, browse an editorial lead story and smaller cards, then open an article with a focused reading width. A call to browse cars connects the journal to the showroom without treating articles as vehicle listings.

## Screens and states

- `/blog`: search, topic dropdown populated from categories with published posts, featured newest article, responsive card grid, pagination when needed, loading, retry and an honest empty state.
- `/blog/:slug`: title, publication date, category, author if available, optional cover image, body paragraphs, return link and showroom link. Draft and archived posts remain unavailable from the public API.
- No article images or stories are fabricated when the API is empty. An image-free post receives a branded cover treatment.

The customer navbar offers a custom account menu with routes for requests, settings, sign-in and sign-out. Customer form selects use the shared `BossSelect` control for consistent keyboard handling and styling.
