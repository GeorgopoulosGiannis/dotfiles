-- pi coding agent in a terminal split (sidekick.nvim CLI integration only).
vim.pack.add { 'https://github.com/folke/sidekick.nvim' }

require('sidekick').setup {
  -- Next Edit Suggestions need a Copilot subscription; only the CLI part is used.
  nes = { enabled = false },
  copilot = { status = { enabled = false } },
  cli = {
    mux = {
      backend = "tmux",
      enabled = true,
    },
    picker = 'telescope',
    win = {
      keys = {
        -- These terminal-mode defaults shadow pi's own keys (<C-b>/<C-f> cursor,
        -- <C-p> cycle model, <C-j>/<C-k> list navigation, <C-l> model selector).
        buffers = false,
        files = false,
        prompt = false,
        nav_down = false,
        nav_up = false,
        nav_right = false,
      },
    },
  },
}

require('which-key').add { { '<leader>c', group = '[C]oding agent (pi)', mode = { 'n', 'x' } } }

local cli = function() return require 'sidekick.cli' end
local map = vim.keymap.set

map('n', '<leader>cc', function() cli().toggle { name = 'pi', focus = true } end, { desc = 'pi: toggle' })
map({ 'n', 'x' }, '<leader>ct', function() cli().send { name = 'pi', msg = '{this}', focus = true } end, { desc = 'pi: send this line/selection' })
map('n', '<leader>cf', function() cli().send { name = 'pi', msg = '{file}', focus = true } end, { desc = 'pi: send file' })
map({ 'n', 'x' }, '<leader>cp', function()
  cli().prompt {
    cb = function(_, text)
      if text then cli().send { name = 'pi', text = text, focus = true } end
    end,
  }
end, { desc = 'pi: pick a prompt' })
map('n', '<leader>cs', function() cli().select { filter = { name = 'pi' } } end, { desc = 'pi: select session' })
map('n', '<leader>cd', function() cli().close { name = 'pi' } end, { desc = 'pi: detach/close session' })
map({ 'n', 'x', 'i', 't' }, '<C-.>', function() cli().focus { name = 'pi' } end, { desc = 'pi: focus' })
