# Delivery Navigator

عايز تطبيق المندوب يكون بمستوى احترافي قريب من تطبيقات التوصيل الكبيرة، الأفضل نخليه 5 @project:6db5d45d-4d31-43a6-a1b1-76442df4367c:"aho5" هوه تكمله للمشروع ده بس ده ابليكيشن المندوب تمام مراحل واضحة: البنية → الواجهات → الطلبات والملاحة → الأرباح والإشعارات → الاختبار والـ Beta.

استخدم البرومبتات بالترتيب، وبعد انتهاء كل مرحلة راجع المشروع قبل الانتقال للي بعدها.

المرحلة 1 — البنية الأساسية والتجهيز    You are a Senior Mobile Architect, Full-Stack Engineer, and Delivery Platform Expert.

Build the DELIVERY DRIVER MOBILE APPLICATION for our Talabat-style delivery platform.

This is the Driver App, not the Customer App.

Continue using the existing project if a driver project already exists. Do not destroy, replace, or redesign existing working functionality unless necessary.

First, analyze the current codebase and establish a production-ready architecture for the Driver Application.

Core requirements:

Clean Architecture

Modular and scalable project structure

Reusable components

Proper state management

Repository pattern

API service layer

Secure authentication

Secure token storage

Error handling

Retry handling

Loading states

Empty states

Skeleton loaders

Offline handling

Local caching

Pagination

Push notification infrastructure

Deep linking readiness

Arabic RTL

English LTR

Dark mode

Responsive layouts

Create the core navigation structure for:

Splash

Login

Registration

OTP Verification

Forgot Password

Home

Available Orders

Active Order

Order Details

Navigation

Earnings

Wallet

Order History

Notifications

Profile

Settings

Support

Driver status system:

Offline

Online

Busy

On Delivery

The application must clearly reflect the driver's current availability and order status.

Do not use fake architectural shortcuts.

Do not create unnecessary duplicate components.

Before finishing this phase, audit the entire project and fix any existing compilation, runtime, navigation, or architecture issues.

At the end, provide:

Completed work

Remaining work

Architecture summary

Known issues

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://driver-route-hero.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/413c2fc6-de98-4f74-aa99-a595d2b6a4fe).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
