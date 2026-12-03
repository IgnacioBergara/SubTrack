/**
 * DELETE /api/account { password } (RF-16)
 * 204 con la cookie de sesión borrada · 400 { errors: ["INVALID_BODY"] }
 * · 403 { errors: ["INVALID_PASSWORD"] } · 401
 */
export async function DELETE(request: Request): Promise<Response> {
  // Pendiente (RF-16)
  void request;
  return Response.json({ errors: ["NOT_IMPLEMENTED"] }, { status: 501 });
}
