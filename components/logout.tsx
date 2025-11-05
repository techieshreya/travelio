"use client";

export const logout = async () => {
  return (
    <button
      type="button"
      onClick={async () => {
        // await auth.api.signOut();
      }}
    >
      Logout
    </button>
  );
};
