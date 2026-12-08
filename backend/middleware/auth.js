import jwt from 'jsonwebtoken'
import User from '../Models/User.js'

export const protect = async (req, res, next) => {
  let token

  if (req.cookies && req.cookies.jwt) {
    token = req.cookies.jwt
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token' })
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    req.user = await User.findById(decoded.userId).select('-password')

    if (!req.user) {
      return res.status(401).json({ message: 'Not authorized, user not found' })
    }

    next()
  } catch (error) {
    console.log(error)
    return res.status(401).json({ message: 'Not authorized, token failed' })
  }
}

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Not authorized, user not found' })
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: `User role ${req.user.role} is not authorized to access this route`
      })
    }

    next()
  }
}