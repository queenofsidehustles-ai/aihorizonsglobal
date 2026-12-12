-- My Products (2026-12-12): a member's own photo of her own product, saved in the private scene-pictures bucket.
-- Run once, before deploying studio-make with product_photo.
alter table public.my_products add column if not exists image_path text;
