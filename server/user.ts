"use server";

import { auth } from "@/lib/auth";
import { authClient } from "@/lib/auth-client";

export const signIn = async (email: string, password: string) => {
  try {
    await auth.api.signInEmail({
      body: {
        email,
        password,
      },
    });
    return {
      success: true,
      message: "Logged In Successfully",
    };
  } catch (error) {
    console.error(error);
    throw error;
  }
};

export const signUp = async (name: string, email: string, password: string) => {
  try {
    console.log("signUp called", email, password, name);
    await auth.api.signUpEmail({
      body: {
        email,
        password,
        name,
      },
    });
    return {
          success: true,
          message: "sign Up Successfully",
    };
  } catch (error) {
    console.error(error);
    throw error;
  }
};

