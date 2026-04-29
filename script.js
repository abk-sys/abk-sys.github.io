const profile = {
  researchThemes: [
    {
      title: "Distributed Optimization",
      text: "Communication-efficient learning algorithms with quantized gradient exchange and error-feedback mechanisms."
    },
    {
      title: "Statistical Modeling",
      text: "Nonparametric methods, change-point detection, risk-neutral density estimation, and inference from complex data."
    },
    {
      title: "Scientific Computing",
      text: "Scalable computational pipelines for signal processing, sparse sensing, geometric modeling, and simulation acceleration."
    }
  ],

  publications: [
    {
      title: "Multi-worker version of Differentially Quantized Gradient Descent for Distributed Optimization",
      authors: "A. Kumar and V. Kostina",
      venue: "In preparation, 2025"
    },
    {
      title: "Novel computational technique for the direct estimation of risk-neutral density using call price data quotes",
      authors: "A. Kumar and S. Kumar",
      venue: "Computational and Applied Mathematics 42, 270, 2023"
    },
    {
      title: "Parameter Estimation in a System of Integro-Differential Equations with Time–Delay",
      authors: "A. Kumar and S. Saxena",
      venue: "IEEE Transactions on Circuits and Systems II, 2023"
    },
    {
      title: "On two new relations between continuous analog signal and discrete-time sequence",
      authors: "A. Kumar",
      venue: "Mechanical Systems and Signal Processing 171, 108649, 2022"
    },
    {
      title: "Model Order Reduction of Some Critical Systems Using an Intelligent Computing Technique",
      authors: "S. Ganguli, P. Nijhawan, M. K. Singla, J. Gupta and A. Kumar",
      venue: "Intelligent Communication and Automation Systems, CRC Press, 2021"
    }
  ],

  experience: [
    {
      title: "Federated Training under Communication Constraints",
      date: "2024–2025",
      text: "Engineered a multi-worker optimization algorithm using quantized gradient exchange, reducing communication to approximately 5–6 bits per coordinate per worker."
    },
    {
      title: "Sparse Signal Processing for 3D Modeling and Asymmetry Detection",
      date: "July–Sept 2025",
      text: "Developed a pipeline for sparse bioimpedance head-scan signals, robust sphere fitting, harmonic interpolation, and asymmetry quantification."
    },
    {
      title: "Distribution Shift Detection",
      date: "2023",
      text: "Built a nonparametric segmentation technique for detecting multiple change points without prior distributional assumptions."
    },
    {
      title: "Risk-Neutral Density Estimation",
      date: "2019",
      text: "Formulated constrained ridge regression methods for extracting density functions from European call price observations."
    }
  ],

  education: [
    {
      degree: "Ph.D. Electrical Engineering",
      school: "California Institute of Technology",
      date: "2022–present"
    },
    {
      degree: "M.S. Electrical Engineering",
      school: "California Institute of Technology",
      date: "2024"
    },
    {
      degree: "B.E. Electrical Engineering",
      school: "Thapar Institute of Engineering and Technology",
      date: "2021"
    }
  ],

  skills: [
    "Distributed Optimization",
    "Statistical Modeling",
    "Quantization",
    "Sparsity",
    "Information Theory",
    "Control Theory",
    "Deep Learning",
    "MATLAB",
    "Python",
    "R"
  ],

  teaching: [
    "Signal-Processing Systems & Transforms",
    "Introduction to Signal Processing from Data",
    "Fundamentals of Information Transmission & Storage",
    "Information Theory & Applications"
  ],

  honors: [
    "Top 3 in undergraduate Electrical Engineering cohort",
    "Founder of EUREKA research and innovation club",
    "Represented India at Intel ISEF",
    "Winner at IRIS Exhibition, Delhi"
  ]
};

function renderCards(id, items) {
  const container = document.getElementById(id);
  container.innerHTML = items.map(item => `
    <article class="card">
      <h3>${item.title}</h3>
      <p>${item.text}</p>
    </article>
  `).join("");
}

function renderPublications() {
  const container = document.getElementById("publicationList");
  container.innerHTML = profile.publications.map(pub => `
    <article class="pub">
      <h3>${pub.title}</h3>
      <p>${pub.authors}</p>
      <span>${pub.venue}</span>
    </article>
  `).join("");
}

function renderExperience() {
  const container = document.getElementById("experienceList");
  container.innerHTML = profile.experience.map(item => `
    <article class="timeline-item">
      <span>${item.date}</span>
      <h3>${item.title}</h3>
      <p>${item.text}</p>
    </article>
  `).join("");
}

function renderEducation() {
  const container = document.getElementById("educationList");
  container.innerHTML = profile.education.map(item => `
    <article class="edu-card">
      <h3>${item.degree}</h3>
      <p>${item.school}</p>
      <span>${item.date}</span>
    </article>
  `).join("");
}

function renderList(id, items) {
  document.getElementById(id).innerHTML = items.map(item => `<li>${item}</li>`).join("");
}

function renderTags() {
  document.getElementById("skillsList").innerHTML =
    profile.skills.map(skill => `<span>${skill}</span>`).join("");
}

document.getElementById("year").textContent = new Date().getFullYear();

document.getElementById("navToggle").addEventListener("click", () => {
  document.getElementById("navLinks").classList.toggle("show");
});

renderCards("researchGrid", profile.researchThemes);
renderPublications();
renderExperience();
renderEducation();
renderTags();
renderList("teachingList", profile.teaching);
renderList("honorsList", profile.honors);
