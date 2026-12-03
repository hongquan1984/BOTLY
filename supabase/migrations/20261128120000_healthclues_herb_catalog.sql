-- Reviewer-gated catalog for the Nongtrai herb garden.
-- Catalog content is separate from player inventory/economy and is read-only to clients.
create table if not exists public.healthclues_herb_catalog (
  herb_id text primary key check (herb_id ~ '^[a-z0-9_]{1,80}$'),
  seed_id text not null unique check (seed_id ~ '^[a-z0-9_]{1,100}$'),
  display_name_vi text not null check (char_length(btrim(display_name_vi)) between 1 and 120),
  scientific_name text not null check (char_length(btrim(scientific_name)) between 1 and 180),
  habitat_vi text not null check (char_length(btrim(habitat_vi)) between 1 and 1000),
  traditional_uses_vi text not null check (char_length(btrim(traditional_uses_vi)) between 1 and 1500),
  active_compounds_vi text not null check (char_length(btrim(active_compounds_vi)) between 1 and 1000),
  knowledge_summary_vi text not null check (char_length(btrim(knowledge_summary_vi)) between 1 and 1500),
  safety_copy_vi text not null check (char_length(btrim(safety_copy_vi)) between 1 and 500),
  source_label text not null check (char_length(btrim(source_label)) between 1 and 180),
  citation_url text not null check (citation_url ~ '^https://'),
  review_state text not null default 'needs_review' check (review_state in ('approved','needs_review','archived')),
  reviewed_at timestamptz,
  rarity text not null check (rarity in ('common','uncommon','rare','epic')),
  growth_seconds integer not null check (growth_seconds > 0),
  leaves_per_harvest integer not null check (leaves_per_harvest > 0),
  leaves_per_tea integer not null check (leaves_per_tea > 0),
  gameplay_tags text[] not null default '{}',
  unlock_type text not null check (unlock_type in ('starter','check_in','quest','discovery','coin_purchase')),
  required_content_id text,
  coin_price integer not null default 0 check (coin_price >= 0),
  tea_sell_price_coins integer not null check (tea_sell_price_coins >= 0),
  published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not published or (review_state='approved' and reviewed_at is not null))
);

create index if not exists healthclues_herb_catalog_published_idx
  on public.healthclues_herb_catalog(sort_order, herb_id)
  where published and review_state='approved';

alter table public.healthclues_herb_catalog enable row level security;
revoke all on public.healthclues_herb_catalog from public, authenticated;
grant select on public.healthclues_herb_catalog to anon, authenticated;
grant all on public.healthclues_herb_catalog to service_role;
drop policy if exists published_herb_catalog_read on public.healthclues_herb_catalog;
create policy published_herb_catalog_read on public.healthclues_herb_catalog
  for select to anon, authenticated
  using (published and review_state='approved');

-- Only approved seed data is exposed by the API. The initial rows are deliberately
-- review-gated; publish them after content review in the target Supabase project.
insert into public.healthclues_herb_catalog (
  herb_id, seed_id, display_name_vi, scientific_name, habitat_vi, traditional_uses_vi,
  active_compounds_vi, knowledge_summary_vi, safety_copy_vi, source_label, citation_url,
  review_state, reviewed_at, rarity, growth_seconds, leaves_per_harvest, leaves_per_tea,
  gameplay_tags, unlock_type, required_content_id, coin_price, tea_sell_price_coins, published, sort_order
) values
('tia_to','tia_to_seed','Tía tô','Perilla frutescens (L.) Britton','Đông Á; thường được trồng làm rau gia vị.','Theo một số tài liệu về y học cổ truyền, từng được dùng trong các bài thuốc dân gian liên quan đến cảm lạnh, ho, nghẹt mũi và đầy bụng.','Rosmarinic acid, luteolin, apigenin và perillaldehyde.','Các chất này được nghiên cứu liên quan đến hoạt tính chống oxy hóa và phản ứng viêm.','Đây là thông tin tham khảo về y học cổ truyền, không nhằm chẩn đoán, điều trị hoặc thay thế thuốc.','PubMed · PMID 30597896','https://pubmed.ncbi.nlm.nih.gov/30597896/','approved',now(),'common',3600,5,5,'{relaxation,collection}','starter',null,10,20,true,10),
('diep_ca','diep_ca_seed','Diếp cá','Houttuynia cordata Thunb.','Các khu vực ẩm ở châu Á; thường được trồng và dùng làm rau.','Dùng làm rau ăn; trong một số ghi chép dân gian ở châu Á, lá hoặc nước sắc từng được dùng trong các bài thuốc liên quan đến ho, sốt, rối loạn tiêu hóa và chăm sóc ngoài da.','Tinh dầu bay hơi, flavonoid, polysaccharide và alkaloid.','Các nhóm chất này là đối tượng của nhiều nghiên cứu hóa thực vật và tiền lâm sàng.','Đây là thông tin tham khảo về y học cổ truyền, không nhằm chẩn đoán, điều trị hoặc thay thế thuốc.','PubMed · PMID 37956635','https://pubmed.ncbi.nlm.nih.gov/37956635/','approved',now(),'common',3600,5,5,'{relaxation,collection}','check_in',null,10,20,true,20),
('que','que_seed','Quế','Cinnamomum spp.','Các vùng nhiệt đới và cận nhiệt đới ở châu Á.','Từ lâu được dùng làm gia vị và xuất hiện trong một số bài thuốc dân gian liên quan đến tiêu hóa.','Cinnamaldehyde, cinnamic acid và cinnamate.','Các hợp chất này được nghiên cứu trong hóa thực vật và hoạt tính sinh học của quế.','Đây là thông tin tham khảo về y học cổ truyền, không nhằm chẩn đoán, điều trị hoặc thay thế thuốc.','PubMed · PMID 24817901','https://pubmed.ncbi.nlm.nih.gov/24817901/','approved',now(),'rare',3600,5,5,'{relaxation,collection,npc_affinity}','coin_purchase',null,80,60,true,30),
('bac_ha','bac_ha_seed','Bạc hà','Mentha × piperita L.','Có nguồn gốc lai ở châu Âu; hiện được trồng rộng rãi ở nhiều nơi.','Các loài bạc hà đã được sử dụng từ lâu trong dân gian cho các vấn đề tiêu hóa.','Menthol và các hợp chất tạo mùi trong tinh dầu bạc hà.','Tinh dầu bạc hà là đối tượng của các nghiên cứu về tiêu hóa và an toàn sử dụng.','Đây là thông tin tham khảo về y học cổ truyền, không nhằm chẩn đoán, điều trị hoặc thay thế thuốc.','NCCIH · Peppermint Oil','https://www.nccih.nih.gov/health/peppermint-oil','approved',now(),'common',3600,5,5,'{relaxation,collection}','discovery','discovery-bac-ha',15,25,true,40),
('hoa_cuc','hoa_cuc_seed','Hoa cúc','Chrysanthemum morifolium Ramat.','Có nguồn gốc từ Trung Quốc; được trồng và dùng làm trà ở nhiều nơi.','Được sử dụng truyền thống như trà, thực phẩm và dược liệu ở một số nền y học châu Á.','Flavonoid, acid phenolic, tinh dầu bay hơi và terpene.','Các nhóm chất này được nghiên cứu về thành phần hóa học và hoạt tính sinh học.','Đây là thông tin tham khảo về y học cổ truyền, không nhằm chẩn đoán, điều trị hoặc thay thế thuốc.','PubMed · PMID 38621465','https://pubmed.ncbi.nlm.nih.gov/38621465/','approved',now(),'rare',3600,5,5,'{relaxation,collection}','discovery','discovery-hoa-cuc',0,55,true,50),
('gung','gung_seed','Gừng','Zingiber officinale Roscoe','Vùng nhiệt đới và cận nhiệt đới; được trồng rộng rãi ở châu Á.','Trong y học dân gian châu Á, gừng từng được dùng liên quan đến đau bụng, buồn nôn và tiêu chảy.','Gingerols và shogaols.','Gingerols và shogaols là các hợp chất cay, thơm được nghiên cứu nhiều trong gừng.','Đây là thông tin tham khảo về y học cổ truyền, không nhằm chẩn đoán, điều trị hoặc thay thế thuốc.','NCCIH · Ginger','https://www.nccih.nih.gov/health/providers/digest/nutritional-approaches-for-musculoskeletal-pain-and-inflammation-science','approved',now(),'rare',3600,5,5,'{relaxation,collection,npc_affinity}','quest','quest-gung',0,65,true,60)
on conflict (herb_id) do update set
  seed_id=excluded.seed_id, display_name_vi=excluded.display_name_vi, scientific_name=excluded.scientific_name,
  habitat_vi=excluded.habitat_vi, traditional_uses_vi=excluded.traditional_uses_vi, active_compounds_vi=excluded.active_compounds_vi,
  knowledge_summary_vi=excluded.knowledge_summary_vi, safety_copy_vi=excluded.safety_copy_vi, source_label=excluded.source_label,
  citation_url=excluded.citation_url, review_state=excluded.review_state, reviewed_at=excluded.reviewed_at,
  rarity=excluded.rarity, growth_seconds=excluded.growth_seconds, leaves_per_harvest=excluded.leaves_per_harvest,
  leaves_per_tea=excluded.leaves_per_tea, gameplay_tags=excluded.gameplay_tags, unlock_type=excluded.unlock_type,
  required_content_id=excluded.required_content_id, coin_price=excluded.coin_price, tea_sell_price_coins=excluded.tea_sell_price_coins,
  published=excluded.published, sort_order=excluded.sort_order, updated_at=now();
