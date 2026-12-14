---
layout: cv
title: "CV"
permalink: /cv/
redirect_from:
  - /resume

# Everything on the CV page is edited here. Layout: _layouts/cv.html.
# Styles: _sass/cm/_cv.scss. Animations: assets/js/modules/cv-figures.js.
# The full CV is files/Academic_CV.pdf; the header thumbnail is
# images/cv/cv-page1-*.{webp,jpg} (regenerate it if the PDF changes).
cv:
  pdf: /files/Academic_CV.pdf
  pdf_download_name: Animesh_Jain_CV.pdf
  position: "PhD Student in Mathematics"
  institution: "George Mason University"
  summary: "Numerical analysis and scientific computing for deterministic and stochastic PDEs, with a focus on finite element methods, PDE-constrained optimization and their operator-theoretic foundations."

  expertise:
    - title: "Optimization"
      figure: optimization
      caption: "Gradient descent with momentum on f(x, y) = (1 − x)² + 5(y − x²)², converging to the minimizer (1, 1)."
      topics: ["PDE-constrained optimization", "Inverse problems", "Adjoint methods", "Risk-averse optimization"]
    - title: "Numerical Analysis"
      figure: mesh
      caption: "Newest-vertex bisection refining toward the re-entrant corner of an L-shaped domain, where solutions are singular."
      topics: ["Finite element methods", "Numerical PDEs", "Numerical linear algebra", "Scientific computing"]
    - title: "Mathematical Foundations"
      figure: paths
      caption: "Brownian sample paths W(t), with the band ±2√t."
      topics: ["Functional analysis", "Stochastic analysis", "Operator theory", "Partial differential equations"]
    - title: "Programming and Tools"
      figure: code
      caption: "Second-order finite differences for −u″ = π² sin πx, in MATLAB."
      topics: ["Python", "C++", "MATLAB", "LaTeX", "Linux-based workflow"]

  experience:
    - period: "Spring 2025 – Present"
      role: "Graduate Research and Teaching Assistant"
      org: "George Mason University"
      advisor: "Prof. Harbir Antil"
      advisor_url: "https://math.gmu.edu/~hantil/"
      text: "Research in PDE-constrained optimization: finite element discretizations, numerical solvers, and adjoint-based methods for computing gradients. Current work covers both the analysis and the computation, for deterministic and stochastic PDE models."
      figure: pde-opt
      caption: "Illustrative example: conjugate gradient iterates for min ½‖y − y<sub>d</sub>‖² + (α/2)‖u‖² subject to −y″ = u on (0, 1), with gradients from adjoint solves. The state y<sub>k</sub> approaches the target y<sub>d</sub>."
    - period: "Spring 2024"
      role: "Master's Thesis: Deterministic and Stochastic Conservation Laws"
      org: "Indian Institute of Technology Roorkee"
      advisor: "Dr. Ankik Giri"
      advisor_url: "https://scholar.google.com/citations?user=ZJ881u8AAAAJ&hl=en"
      text: "A study of first-order hyperbolic conservation laws: how shocks form, global weak solutions, the Rankine–Hugoniot condition and entropy methods. The thesis then extends the analysis to stochastic conservation laws with additive noise."
      figure: burgers
      caption: "Illustrative example, not a result from the thesis: the inviscid Burgers equation u<sub>t</sub> + (u²/2)<sub>x</sub> = 0 with u(x, 0) = sin 2πx. Characteristics (lower panel) cross at t* = 1/2π, and a stationary shock forms at x = 1/2."

  awards:
    - title: "IIT–JAM Mathematics"
      date: "March 2022"
      note: "National-level graduate entrance examination"
      stats:
        - { prefix: "AIR", number: 191, label: "All India Rank" }
    - title: "Academic Excellence Award"
      org: "Ryan International School"
      date: "July 2019"
      note: "Board examinations"
      stats:
        - { prefix: "Rank", number: 1, label: "Science Stream, Gold Medal" }
        - { number: 7, suffix: "th", label: "In the district" }
---
