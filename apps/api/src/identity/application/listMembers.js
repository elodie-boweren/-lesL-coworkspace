/**
 * ListMembers — filter members by account status (admin).
 */
function createListMembers({ memberRepository }) {
  return async function listMembers({ status } = {}) {
    if (status) {
      return memberRepository.findByAccountStatus(status);
    }
    return memberRepository.findAll();
  };
}

module.exports = { createListMembers };
