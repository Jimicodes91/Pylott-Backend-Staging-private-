import { randomInt } from 'crypto';
import HttpError from '../utils/errorHandler';

export function normalizeURL(targetURL: string, baseURL?: string): string {
  // If the target URL starts with "//", assume "https" protocol
  if (targetURL.startsWith('//')) {
    targetURL = 'https:' + targetURL;
  }
  // If the target URL is a relative path, append it to the base URL
  else if (targetURL.startsWith('/') && baseURL) {
    targetURL = baseURL + targetURL;
  }
  // If the target URL lacks a protocol, assume "https"
  else if (!targetURL.startsWith('http://') && !targetURL.startsWith('https://')) {
    targetURL = 'https://' + targetURL;
  }

  try {
    const parsedURL = new URL(targetURL);
    return parsedURL.href;
  } catch (error) {
    //@klaus139 Do something with the error
    console.log(error.message); // added to bypass pre-commit (please fix)
    throw new HttpError('Link is invalid, please provide a valid link ⚠️', 400);
  }
}

export function strongEmail(email: string) {
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(email);
}

export function strongPassword(password: string) {
  const passwordRegex = /^(?=.*?[A-Z])(?=.*?[a-z])(?=.*?[0-9])(?=.*?[#?!@$%^&*-]).{8,}$/;
  return passwordRegex.test(password);
}

export function toTitleCase(str) {
  return str
    ?.toLowerCase()
    ?.split(' ')
    ?.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    ?.join(' ');
}

export const sleep = (ms) => {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
};

// Generate a 6-digit OTP from a cryptographically secure source
export const generateOTP = (): string => {
  return randomInt(100000, 1000000).toString();
};
