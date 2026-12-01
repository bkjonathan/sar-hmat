import type { Functions } from "firebase/functions";

let functions: Functions | undefined;

export async function callFunction<Input, Result>(
  endpoint: string,
  input: Input,
  timeout: number,
) {
  const { connectFunctionsEmulator, getFunctions, httpsCallable } =
    await import("firebase/functions");
  if (!functions) {
    const instance = getFunctions(undefined, "asia-southeast1");
    if (process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "true") {
      connectFunctionsEmulator(instance, window.location.hostname, 5001);
    }
    functions = instance;
  }
  const callable = httpsCallable<Input, Result>(functions, endpoint, {
    timeout,
  });
  const { data } = await callable(input);
  return data;
}
