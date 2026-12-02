# Security

To report a security problem in these skills or scripts, write to x402@tbs-digital.com. Do not put a private key, a seed phrase or any secret in the message.

The scripts read a signing key only from the environment variable `EVM_PRIVATE_KEY`, call only `x402.tbs-digital.com`, and refuse any price above the maximum given with `--max-usdc` before anything is signed.
