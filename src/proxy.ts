import { clerkMiddleware } from '@clerk/nextjs/server';

// Makes the Clerk session available to the app. Each private page and API route
// checks the signed-in user itself (getAppState or auth()).
export default clerkMiddleware();

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
