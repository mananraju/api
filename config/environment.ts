import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true });

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.startsWith('<')) {
    throw new Error(`Missing environment variable ${name}. Copy .env.example to .env and set it.`);
  }
  return value;
}

export const environment = {
  baseUrl: process.env.BASE_URL ?? 'https://restful-booker.herokuapp.com',
  get username(): string {
    return required('API_USERNAME');
  },
  get password(): string {
    return required('API_PASSWORD');
  },
};
