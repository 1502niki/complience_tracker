import jwt from 'jsonwebtoken';

export interface AuthUser {
  id: number;
  email: string;
  name: string;
}

export const getUser = (req: any): AuthUser | null => {
  const authHeader = req.headers.authorization;

  if (!authHeader) return null;

  const token = authHeader.replace('Bearer ', '');

  try {
    const user = jwt.verify(token, process.env.JWT_SECRET as string) as AuthUser;
    return user;
  } catch {
    return null;
  }
};