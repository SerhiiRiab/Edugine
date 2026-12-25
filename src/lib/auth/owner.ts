// The platform owner's account (the same address /admin and /studio check):
// platform-wide pages — analytics of every tutor, the lesson generator,
// Studio — open only for it, whatever the role.
export const OWNER_EMAIL = 'ryabushey@gmail.com'

export const isPlatformOwner = (email: string | null | undefined) => !!email && email.toLowerCase() === OWNER_EMAIL
