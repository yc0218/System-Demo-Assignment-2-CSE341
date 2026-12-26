import { pictureLookup } from '@ppdk/shared-contracts';

/** Avatars and passcode pictures. Plug-ins bring their own in their assets folder. */
export const picture = pictureLookup(import.meta.glob<string>('./pictures/*.svg', { eager: true, import: 'default' }));
