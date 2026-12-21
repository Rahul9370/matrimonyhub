# Security Policy — MatrimonyHub

## Supported Scope

This repository implements the MatrimonyHub web application (React/TypeScript frontend + Django/DRF backend).

## Security Principles

1. **No Real Personal Data in Repository:** All demo/seed/test profiles use strictly synthetic data.
2. **Authentication & Session Hygiene:** Passwords are hashed using Django's built-in PBKDF2/Argon2 hashers. Access tokens are short-lived JWTs kept in memory; refresh tokens use `HttpOnly`, `SameSite=Lax` cookies with rotation and blacklisting on logout.
3. **Privacy-by-Default:** Phone numbers, emails, and private profile details are withheld from unauthorized callers. Profile photos are served through an authorization-checked endpoint.
4. **Input & Upload Validation:** All API inputs are validated via DRF serializers; uploaded images undergo extension allowlisting, Pillow content verification, EXIF stripping/re-encoding, and randomized UUID naming.
5. **No Secrets in Code:** Environment secrets are read from environment variables and never committed.

## Reporting a Vulnerability

Please report suspected security vulnerabilities privately to the repository maintainer (`Rahul9370`) via GitHub Security Advisories (if enabled on the repository) or direct maintainer contact rather than posting exploit details in public issues.

Include:
- Affected component or endpoint
- Steps to reproduce
- Potential impact and suggested remediation
