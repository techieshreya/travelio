"use server";
import { auth } from "@/lib/auth";
import { success } from "zod";

export const signIn = async (email: string, password: string) => {
  try{
    await auth.api.signInEmail({
        body: {
          email,
          password,
        },
      });
   return {
     success: true,
     message: "Logged In Successfully"
   } 
  } catch(error){
    console.error(error);
    throw error;
  }
  
};

export const signUp = async (email: string, password: string, name: string) => {
  await auth.api.signUpEmail({
    body: {
      email,
      password,
      name,
    },
  });
}