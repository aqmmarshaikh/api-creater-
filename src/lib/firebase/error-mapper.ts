/**
 * Maps raw Firebase error codes to friendly, secure user-facing messages.
 */
export function mapFirebaseAuthError(error: any): string {
  if (!error) return "An unexpected error occurred. Please try again.";

  const code = error.code || error.message || "";

  switch (code) {
    case "auth/invalid-email":
      return "The email address is invalid.";
    case "auth/user-disabled":
      return "This account has been disabled. Please contact support.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Email or password is incorrect.";
    case "auth/email-already-in-use":
      return "An account with this email already exists.";
    case "auth/weak-password":
      return "Password is too weak. Please use at least 8 characters.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a few moments and try again.";
    case "auth/network-request-failed":
      return "Network error. Please check your internet connection and try again.";
    case "auth/popup-closed-by-user":
      return "Sign-in popup was closed before completing.";
    case "auth/requires-recent-login":
      return "This action requires recent authentication. Please sign in again.";
    default:
      return error.message || "Authentication failed. Please check your credentials.";
  }
}
