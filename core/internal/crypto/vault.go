package crypto

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"io"
)

// Vault provides AES-256-GCM encryption for stored BYOC credentials/cookies
// and HMAC-SHA256 signing for anti-hotlink media proxy URLs.
type Vault struct {
	encKey  [32]byte
	signKey [32]byte
}

// NewVault derives distinct encryption and signing keys from a master secret.
func NewVault(secret string) *Vault {
	enc := sha256.Sum256([]byte("rssbar:vault:enc:v1:" + secret))
	sign := sha256.Sum256([]byte("rssbar:media:sign:v1:" + secret))
	return &Vault{
		encKey:  enc,
		signKey: sign,
	}
}

// Encrypt encrypts plaintext into base64-encoded nonce||ciphertext.
func (v *Vault) Encrypt(plaintext []byte) (string, error) {
	block, err := aes.NewCipher(v.encKey[:])
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return "", err
	}
	sealed := gcm.Seal(nonce, nonce, plaintext, nil)
	return base64.StdEncoding.EncodeToString(sealed), nil
}

// Decrypt decrypts base64-encoded nonce||ciphertext back into plaintext.
func (v *Vault) Decrypt(encoded string) ([]byte, error) {
	raw, err := base64.StdEncoding.DecodeString(encoded)
	if err != nil {
		return nil, err
	}
	block, err := aes.NewCipher(v.encKey[:])
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	ns := gcm.NonceSize()
	if len(raw) < ns {
		return nil, errors.New("ciphertext too short")
	}
	return gcm.Open(nil, raw[:ns], raw[ns:], nil)
}

// SignToken returns a short URL-safe HMAC-SHA256 signature (32 hex chars / 128-bit) for media URLs.
func (v *Vault) SignToken(payload string) string {
	mac := hmac.New(sha256.New, v.signKey[:])
	mac.Write([]byte(payload))
	sum := mac.Sum(nil)
	return hex.EncodeToString(sum[:16])
}

// VerifyToken verifies an HMAC signature in constant time.
func (v *Vault) VerifyToken(payload, sig string) bool {
	expected := v.SignToken(payload)
	return hmac.Equal([]byte(expected), []byte(sig))
}

// RandomHex generates n random bytes encoded as hex.
func RandomHex(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
