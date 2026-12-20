declare module 'unicode-confusables' {
  export function confusables(text: string): Array<{
    point: string;
    similarTo: string;
  }>;
  export function rectifyConfusion(text: string): string;
}
