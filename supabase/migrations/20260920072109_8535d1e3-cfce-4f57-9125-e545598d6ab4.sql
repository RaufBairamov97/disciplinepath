INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'coach'::public.app_role
FROM auth.users u
WHERE u.id = 'de081d72-75f7-4dd2-baae-90ddde99f54c'
ON CONFLICT (user_id, role) DO NOTHING;

INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'client'::public.app_role
FROM auth.users u
WHERE u.id <> 'de081d72-75f7-4dd2-baae-90ddde99f54c'
ON CONFLICT (user_id, role) DO NOTHING;

INSERT INTO public.profiles (id, email, display_name)
SELECT u.id, u.email, split_part(COALESCE(u.email, ''), '@', 1)
FROM auth.users u
ON CONFLICT (id) DO NOTHING;