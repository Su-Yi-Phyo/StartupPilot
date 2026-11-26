export interface RegistrationInput {
  name: string;
  email: string;
  password: string;
}

export interface RegisteredUser {
  verificationRequired?: boolean;
  verificationEmailSent?: boolean;
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export async function register(input: RegistrationInput): Promise<RegisteredUser> {
  let response: Response;
  try {
    response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(input),
    });
  } catch {
    throw new Error('Unable to connect. Check your connection and try again.');
  }
  if (response.status === 409) throw new Error('An account with this email already exists.');
  if (response.status === 400) throw new Error('Please check your details and try again.');
  if (response.status === 503) throw new Error('Email registration is temporarily unavailable while the confirmation email service is being configured. Existing accounts can still sign in.');
  if (!response.ok) throw new Error('Unable to create your account right now. Please try again later.');
  return response.json() as Promise<RegisteredUser>;
}
