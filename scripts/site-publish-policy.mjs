// Only runtime resources belong under the public /src path. Never recursively
// copy source: new modules, tests and configuration must stay out of the site.
export const publicSourceAssets=Object.freeze([
 'logo.svg','icon-192.png','icon-512.png','google-logo.png','github-logo.svg',
 'microsoft-logo.svg','cork.svg','student.webmanifest','teacher.webmanifest',
 'assistant.webmanifest','admin.webmanifest','public-pages.css',
]);
export const copyrightBanner='/*! 704 Class System. Copyright (c) 2026 easonlin2013927. All rights reserved. Project-owned materials: see LICENSE.txt; third-party terms: NOTICE.txt. */';

// Crawler preferences are not authentication or an anti-screenshot mechanism.
export function protectPublishedHtml(html){
 const clean=html.replace(/<meta\b(?=[^>]*\bname=["']robots["'])[^>]*>\s*/gi,'');
 return clean.replace(/<head>/i,'<head>\n<meta name="robots" content="noindex,nofollow,nosnippet,noimageindex">\n<meta name="copyright" content="704 Class System — All rights reserved; third-party rights preserved.">');
}
