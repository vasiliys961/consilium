'use client';
import { createAuthClient } from 'better-auth/react';
export const billingAuthClient=createAuthClient({basePath:'/api/billing/auth'});
