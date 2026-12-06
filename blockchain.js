const crypto = require('crypto');
const { JsonRpcProvider, Wallet } = require('ethers');

const RPC_URL = process.env.RPC_URL || 'http://127.0.0.1:8545';
// Public Hardhat test key (account #0). Never use it on a real network.
const TEST_PRIVATE_KEY = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';

const provider = new JsonRpcProvider(RPC_URL, 31337, { staticNetwork: true });
const wallet = new Wallet(TEST_PRIVATE_KEY, provider);

function hashSubmission({ id, projectTitle, githubUrl, summary, status }) {
  const payload = JSON.stringify({ id, projectTitle, githubUrl, summary, status });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

async function recordApproval(submission) {
  try {
    const hash = hashSubmission(submission);
    const tx = await wallet.sendTransaction({ to: wallet.address, data: `0x${hash}` });
    await tx.wait();
    return { hash, txHash: tx.hash };
  } catch (error) {
    console.error(`Blockchain record skipped: ${error.message}`);
    return null;
  }
}

module.exports = { hashSubmission, recordApproval };