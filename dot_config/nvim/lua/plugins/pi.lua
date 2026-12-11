-- Bridge to a running pi session (needs the npm:pi-nvim package on the pi side).
vim.pack.add { 'https://github.com/carderne/pi-nvim' }

-- Default <leader>p would clash with the buffer-local Python group (venv-selector.lua)
require('pi-nvim').setup { set_default_keymaps = false }

vim.keymap.set({ 'n', 'x' }, '<leader>P', ':Pi<CR>', { desc = 'Send to [P]i', silent = true })
