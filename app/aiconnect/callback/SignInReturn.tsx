'use client';

import { useEffect } from 'react';
import { finishSignIn } from '@tensorpass/aiconnect/callback';

export function SignInReturn() {
  useEffect(() => { finishSignIn(); }, []);
  return null;
}
