import jwt from 'jsonwebtoken'

export const generateToken = (userId, res) => {
  const token = jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: '30d',
    algorithm: 'HS256'
  })

  res.cookie('jwt', token, {
    httpOnly: true,
    secure: true, // Must be true for SameSite=None
    sameSite: 'none', // Allows cross-site cookies
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: '/'
  })

  return token
}