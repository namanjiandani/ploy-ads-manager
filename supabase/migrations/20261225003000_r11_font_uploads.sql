-- R11 D4: the text layer's font file is kept beside the ads it is set on
-- (src/lib/ads/font.ts), so the bucket must take TrueType files too.
update storage.buckets
set allowed_mime_types = array_append(allowed_mime_types, 'font/ttf')
where id = 'ad-images'
  and allowed_mime_types is not null
  and not 'font/ttf' = any (allowed_mime_types);
