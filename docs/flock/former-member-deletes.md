# A former member asks to have a post deleted

Until former members can do this themselves (required by June 1, 2027, `docs/BACKLOG.md`). It works for posts and comments.

Nobody else can see what they posted: the Flock hides everything by someone whose membership has ended. It would show again if they rejoined, so it still has to be deleted.

1. **Check it's them.** The request has to come from the email address on their Kya & Co. account. If it doesn't, ask them to write from that one.
2. **Ask which one**, if it isn't clear: roughly when they posted it and what it said. If they want everything gone, they can also delete their whole account in Settings, but that removes their birds and care records too.
3. **Find it.** In the Supabase SQL editor, on the production project, put their email address in and run this. It only reads.

```sql
select x.* from (
  select 'post' as kind, p.id, p.created_at, p.title, left(p.body, 200) as words, p.author_id from public.flock_posts p
  union all
  select 'comment', c.id, c.created_at, null, left(c.body, 200), c.author_id from public.flock_comments c
) x
join auth.users u on u.id = x.author_id
where lower(u.email) = lower('THEIR EMAIL')
order by x.created_at desc;
```

4. **Delete it.** Put in the same email address and the `id` from step 3, and run this. It does what the app's own Delete does: the post or comment, and any comments or replies under it, go at once and are deleted for good after 180 days, photos included. It stops without changing anything if the id isn't theirs.

```sql
do $$
declare
  v_email text := 'THEIR EMAIL';
  v_id uuid := 'THE ID';
  v_author uuid;
  v_kind text;
  v_held uuid;
  v_until timestamptz := now() + private.flock_deleted_hold();
begin
  select u.id into v_author from auth.users u where lower(u.email) = lower(v_email);
  select 'post' into v_kind from public.flock_posts p where p.id = v_id and p.author_id = v_author;
  if v_kind is null then
    select 'comment' into v_kind from public.flock_comments c where c.id = v_id and c.author_id = v_author;
  end if;
  if v_kind is null then raise exception 'Nothing deleted: that id is not by that person.'; end if;

  if v_kind = 'post' then
    insert into public.flock_deleted_items (kind, original_id, author_id, row_data, photo_paths, purge_after)
    select 'post', p.id, p.author_id, to_jsonb(p), p.photo_paths, v_until from public.flock_posts p where p.id = v_id
    returning id into v_held;
  else
    insert into public.flock_deleted_items (kind, original_id, author_id, row_data, photo_paths, purge_after)
    select 'comment', c.id, c.author_id, to_jsonb(c), array_remove(array[c.photo_path], null), v_until from public.flock_comments c where c.id = v_id
    returning id into v_held;
  end if;
  insert into public.flock_deleted_items (kind, original_id, author_id, held_with, row_data, photo_paths, purge_after)
  select 'comment', c.id, c.author_id, v_held, to_jsonb(c), array_remove(array[c.photo_path], null), v_until
  from public.flock_comments c
  where (v_kind = 'post' and c.subject_type = 'post' and c.subject_id = v_id) or (v_kind = 'comment' and c.parent_id = v_id);

  if v_kind = 'post' then delete from public.flock_posts where id = v_id;
  else delete from public.flock_comments where id = v_id; end if;
end $$;
```

5. **Run step 3 again** to see that it's gone, and write back: "It's deleted. Nobody can see it, and it will be gone from our records for good after 180 days."
