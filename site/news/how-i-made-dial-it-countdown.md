---
title: How I made Dial It Countdown without writing code
date: 2026-12-10
description: I do not write code. Claude Code wrote Dial It Countdown from my prompts, and I tested it on my own Stream Deck.
---

So here is the thing: I do not write code, and I do not run it either. Dial It Countdown was made by Claude Code, my AI agent, from my prompts. I am the owner, the tester and the one who decides. Claude writes the code, tests it and releases it, and I put it on my own Stream Deck, turn the dial and say yes or no.

## From Dial Timer to Dial It Countdown

The work started on 10 August 2026. The first name was "Dial Timer", then "Dial Countdown", and with version 5.0.0 on 11 October 2026 it became Dial It Countdown, with a new Marketplace listing. The git history has more than 150 commits now, and all but six of them carry the line "Co-Authored-By: Claude". The changelog has 36 versions, and 473 automated tests run before each release. I did not write one of those tests.

## Five redesigns, and the plain one won

And here is the part I like most. We tried five redesigns of the dial, and on paper each one was clever. Then I tried them on the real hardware, and I rejected all five. The plain version won: you turn the dial, you see the time, and the timer does exactly what you set. Explicit control, not clever guessing. A test on the real thing beats any good idea in a chat, and that's why I test every version on my own Stream Deck.

## When something does not work for you

The plugin is free and open source, under the MIT licence, and it lives [on GitHub](https://github.com/promptityourself/piy-dial-countdown).

If the plugin does something strange on your computer, open an issue there. That's how version 5.0.1 happened. Two users reported that the alert sound did not play on some Windows 11 computers, so I gave their reports to Claude, he fixed it, and both of them confirmed the fix the same day. Very good. So tell us what you see, which system you use, and what you expected. That is all Claude needs to start.

## Make your own tool

If you like the plugin, you can make a tool like this the same way: by prompting, and by testing it on your own hardware. You don't have to be a coder for that. I mean, I am not one. This is what I teach in Prompt It Yourself: online courses that teach people who do not code to work with Claude Code, their AI agent, on their own computer, with a weekly live AMA. Have a look: [promptityourself.com](https://promptityourself.com/?utm_source=dialitcountdown&utm_medium=referral&utm_campaign=project)
