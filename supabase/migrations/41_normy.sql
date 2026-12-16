-- RegulaQuest · 41 · Normy – výtahy a vazby „předpoklad shody“
-- * documents.meta: údaje o normě (označení, ČSN, harmonizace k předpisům, stav, kde ji najít, vlastní shrnutí,
--   co v ní najdete, praxe – jak zkoušet / co dělat). Text normy se do aplikace nevkládá – jednotky dokumentu typu
--   „Technická norma“ obsahují vlastní shrnutí kapitol, ne znění normy.
-- * Nové typy vazeb pro propojení s předpisy podle přílohy Z normy (vlastní zpracování, ne kopie tabulky):
--   harmonised = požadavek předpisu norma pokrývá, harmonised_partial = pokrývá částečně.
-- Lze spustit opakovaně.

alter table public.documents add column if not exists meta jsonb not null default '{}';
alter table public.documents drop constraint if exists documents_meta_size;
alter table public.documents add constraint documents_meta_size check (pg_column_size(meta) < 60000);

alter table public.relations drop constraint if exists relations_relation_type_check;
alter table public.relations add constraint relations_relation_type_check
  check (relation_type in ('guidance', 'references', 'related', 'supplements', 'amends', 'harmonised', 'harmonised_partial'));

create or replace function rq_private.check_relation(p_source text, p_target text, p_type text, p_rationale text)
returns void language plpgsql stable set search_path = public as $$
begin
  if p_source = p_target then raise exception 'Nelze propojit ustanovení samo se sebou'; end if;
  if p_type not in ('guidance', 'references', 'related', 'supplements', 'amends', 'harmonised', 'harmonised_partial') then raise exception 'Neznámý typ vazby'; end if;
  if coalesce(btrim(p_rationale), '') = '' or length(p_rationale) > 15000 then raise exception 'Doplňte přiměřené zdůvodnění vazby'; end if;
  if not exists (select 1 from public.units where id = p_source and not archived) then raise exception 'Neznámé ustanovení: %', p_source; end if;
  if not exists (select 1 from public.units where id = p_target and not archived) then raise exception 'Neznámé ustanovení: %', p_target; end if;
end $$;

create or replace function public.rq_update_document(p_id text, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare d public.documents; v_topics text[];
begin
  perform rq_private.require_admin();
  select * into d from public.documents where id = p_id;
  if not found then raise exception 'Neznámý dokument'; end if;
  if p ? 'topics' then
    if jsonb_typeof(p->'topics') <> 'array' or jsonb_array_length(p->'topics') > 40 then
      raise exception 'Neplatné odborné tagy (max. 40)';
    end if;
    select coalesce(array_agg(distinct btrim(t)), '{}') into v_topics
      from jsonb_array_elements_text(p->'topics') t where btrim(t) <> '';
    if exists (select 1 from unnest(v_topics) t where length(t) > 70) then raise exception 'Tag může mít nejvýše 70 znaků'; end if;
  end if;
  update public.documents set
    title = coalesce(nullif(btrim(p->>'title'), ''), title),
    family = coalesce(nullif(btrim(p->>'family'), ''), family),
    kind = coalesce(p->>'kind', kind),
    version = coalesce(p->>'version', version),
    valid_date = case when p ? 'valid_date' then nullif(p->>'valid_date', '')::date else valid_date end,
    publisher = coalesce(p->>'publisher', publisher),
    url = coalesce(btrim(p->>'url'), url),
    short_title = coalesce(left(btrim(p->>'short_title'), 120), short_title),
    meta = case when p ? 'meta' and jsonb_typeof(p->'meta') = 'object' then p->'meta' else meta end,
    updated_at = now(), updated_by = auth.uid()
  where id = p_id;
  -- Původ, druh a tagy jsou společné pro všechny jazykové verze téhož předpisu.
  update public.documents set
    jurisdiction = coalesce(p->>'jurisdiction', jurisdiction),
    document_type = coalesce(p->>'document_type', document_type),
    topics = coalesce(v_topics, topics),
    featured = coalesce((p->>'featured')::boolean, featured),
    featured_sort = coalesce((p->>'featured_sort')::int, featured_sort),
    updated_at = now(), updated_by = auth.uid()
  where group_key = d.group_key;
end $$;

create or replace function rq_private.reader_data(p_draft boolean) returns jsonb
language sql stable set search_path = public as $$
  with recursive live as (select * from public.units where not archived
    and document_id not in (select id from public.documents where archived)),
  good as (select id from live where btrim(body) <> '' and (p_draft or text_status = 'verified')),
  anc as (
    select l.parent_id as id from live l join good g on g.id = l.id where l.parent_id is not null
    union
    select l.parent_id from live l join anc a on a.id = l.id where l.parent_id is not null),
  included as (select id from good union select a.id from anc a join live l on l.id = a.id),
  u as (
    select l.*, (l.id not in (select id from good)) as nav from live l where l.id in (select id from included)),
  docs as (select * from public.documents where id in (select document_id from u)),
  rel as (select * from public.relations where status = any(case when p_draft then array['approved','proposed'] else array['approved'] end)
          and source_id in (select id from good) and target_id in (select id from good)),
  com as (select * from public.comments where status = any(case when p_draft then array['approved','draft'] else array['approved'] end)
          and unit_id in (select id from good)),
  pth as (select * from public.paths where status = any(case when p_draft then array['published','draft'] else array['published'] end)),
  stp as (select s.* from public.path_steps s join pth on pth.id = s.path_id where s.unit_id is null or s.unit_id in (select id from good)),
  cas as (select * from public.cases where status = any(case when p_draft then array['published','draft'] else array['published'] end)),
  trm as (select * from public.terms where status = any(case when p_draft then array['approved','draft'] else array['approved'] end)
          and unit_id in (select id from good))
  select jsonb_build_object(
    'format', 'regulaquest-education-v1',
    'mode', case when p_draft then 'draft' else 'published' end,
    'published_at', now(),
    'notice', 'Legislativní texty jsou informační kopií. Ověřujte aktuální oficiální znění a právní závaznost zdrojů.',
    'documents', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'family', family, 'kind', kind,
        'language', language, 'version', version, 'valid_date', valid_date, 'publisher', publisher, 'url', url,
        'group_key', group_key, 'jurisdiction', jurisdiction, 'document_type', document_type, 'topics', topics,
        'short_title', short_title, 'featured', featured, 'featured_sort', featured_sort, 'meta', meta) order by id) from docs), '[]'),
    'units', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'document_id', document_id, 'parent_id', parent_id,
        'kind', kind, 'label', label,
        'heading', heading,
        'body', case when nav then '' else body end,
        'content_blocks', case when nav then null else content_blocks end,
        'locator', locator,
        'text_status', case when nav then 'navigation_only' else text_status end,
        'sort_order', sort_order, 'navigation_only', nav, 'tags', tags) order by document_id, sort_order, id) from u), '[]'),
    'paths', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'description', p.description, 'status', p.status,
        'steps', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'unit_id', s.unit_id, 'title', s.title, 'note', s.note,
            'anchor_text', s.anchor_text, 'anchor_occurrence', s.anchor_occurrence) order by s.sort, s.id) from stp s where s.path_id = p.id), '[]'))
        order by p.sort, p.title) from pth p where exists (select 1 from stp s where s.path_id = p.id)), '[]'),
    'cases', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'summary', c.summary, 'assignment', c.assignment,
        'conclusion', c.conclusion, 'status', c.status, 'area_keys', c.area_keys, 'tags', c.tags,
        'steps', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'body', s.body,
            'unit_id', case when s.unit_id in (select id from good) then s.unit_id end) order by s.sort, s.id) from public.case_steps s where s.case_id = c.id), '[]'),
        'unit_ids', coalesce((select jsonb_agg(l.unit_id order by l.unit_id) from public.case_links l where l.case_id = c.id and l.unit_id in (select id from good)), '[]'))
        order by c.sort, c.title) from cas c), '[]'),
    'areas', coalesce((select jsonb_agg(jsonb_build_object('key', key, 'name', name, 'description', description) order by sort, name)
        from public.areas where not archived), '[]'),
    'document_areas', coalesce((select jsonb_agg(jsonb_build_object('group_key', da.group_key, 'area_key', da.area_key, 'role', da.role, 'note', da.note, 'sort', da.sort)
        order by da.area_key, da.sort) from public.document_areas da join public.areas ar on ar.key = da.area_key and not ar.archived
        where da.group_key in (select coalesce(group_key, id) from docs)), '[]'),
    'tag_groups', coalesce((select jsonb_agg(jsonb_build_object('key', key, 'name', name, 'area_keys', area_keys) order by sort, name) from public.tag_groups), '[]'),
    'guide', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'prompt', prompt, 'help', help, 'multi', multi, 'area_keys', area_keys, 'options', options)
        order by sort, id) from public.guide_questions where not archived), '[]'),
    'tags', coalesce((select jsonb_agg(jsonb_build_object('key', t.key, 'group_key', t.group_key, 'name', t.name) order by g.sort, t.sort, t.name)
        from public.tags t join public.tag_groups g on g.key = t.group_key where not t.archived), '[]'),
    'relations', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'source_id', source_id, 'target_id', target_id,
        'relation_type', relation_type, 'rationale', rationale, 'status', status,
        'anchor_text', anchor_text, 'anchor_occurrence', anchor_occurrence) order by id) from rel), '[]'),
    'comments', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'unit_id', unit_id, 'kind', kind, 'language', language,
        'body', body, 'author', author, 'status', status, 'updated_at', updated_at,
        'anchor_text', anchor_text, 'anchor_occurrence', anchor_occurrence) order by id) from com), '[]'),
    'terms', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'unit_id', unit_id, 'number', number, 'name', name,
        'forms', forms, 'language', language, 'status', status) order by unit_id, number) from trm), '[]'),
    'counts', jsonb_build_object('documents', (select count(*) from docs), 'units', (select count(*) from u),
        'verified_units', (select count(*) from good), 'navigation_units', (select count(*) from u where nav),
        'relations', (select count(*) from rel), 'comments', (select count(*) from com)))
$$;
