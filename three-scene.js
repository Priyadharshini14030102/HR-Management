/**
 * NexaHR Enterprise - 3D Performance & Spatial Depth Engine
 * High-performance WebGL 3D Globe, NRI Hub Arcs, GPU Particle Constellation & 3D Card Tilt Physics
 */

class Nexa3DEngine {
  constructor() {
    this.canvas = document.getElementById('three-bg-canvas');
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.particles = null;
    this.globe = null;
    this.rings = [];
    this.arcLines = [];
    this.arcParticles = [];
    this.baseRotation = 0;
    this.mouseX = 0;
    this.mouseY = 0;
    this.targetMouseX = 0;
    this.targetMouseY = 0;
    this.windowHalfX = window.innerWidth / 2;
    this.windowHalfY = window.innerHeight / 2;
    this.isReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.is3DActive = true;
    this.rafId = null;

    this.init();
  }

  init() {
    if (!this.canvas || typeof THREE === 'undefined') {
      console.warn('Three.js or Canvas not found, running in CSS 3D fallback mode.');
      this.init3DTiltEffects();
      return;
    }

    this.initWebGLScene();
    this.init3DTiltEffects();
    this.bindEvents();
    this.animate();
  }

  // Convert Latitude / Longitude to 3D Sphere Vector
  latLonToVector3(lat, lon, radius) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180);
    const x = -(radius * Math.sin(phi) * Math.cos(theta));
    const z = (radius * Math.sin(phi) * Math.sin(theta));
    const y = (radius * Math.cos(phi));
    return new THREE.Vector3(x, y, z);
  }

  initWebGLScene() {
    // 1. Scene Setup
    this.scene = new THREE.Scene();

    // 2. Camera Setup
    this.camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 1, 2500);
    this.camera.position.z = 620;

    // 3. Renderer with high performance & antialias
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    // 4. Create 3D Holographic Globe
    const globeRadius = 180;
    this.globe = new THREE.Group();
    this.globe.position.set(window.innerWidth > 900 ? 250 : 0, -15, -80);
    this.scene.add(this.globe);

    // Outer Wireframe Lattice
    const globeGeometry = new THREE.IcosahedronGeometry(globeRadius, 2);
    const globeMaterial = new THREE.MeshBasicMaterial({
      color: 0x6366f1,
      wireframe: true,
      transparent: true,
      opacity: 0.22
    });
    const globeMesh = new THREE.Mesh(globeGeometry, globeMaterial);
    this.globe.add(globeMesh);

    // Inner Glowing Core Sphere
    const innerGeo = new THREE.SphereGeometry(globeRadius * 0.94, 32, 32);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x1e1b4b,
      transparent: true,
      opacity: 0.45,
      wireframe: false
    });
    const innerSphere = new THREE.Mesh(innerGeo, innerMat);
    this.globe.add(innerSphere);

    // 5. Global NRI Hub Orbit Rings
    const ringGeo1 = new THREE.RingGeometry(225, 227, 64);
    const ringMat1 = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.3 });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI / 2.3;
    ring1.rotation.y = Math.PI / 6;
    this.globe.add(ring1);
    this.rings.push(ring1);

    const ringGeo2 = new THREE.RingGeometry(265, 266.5, 64);
    const ringMat2 = new THREE.MeshBasicMaterial({ color: 0xa855f7, side: THREE.DoubleSide, transparent: true, opacity: 0.22 });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = -Math.PI / 3;
    ring2.rotation.y = -Math.PI / 4;
    this.globe.add(ring2);
    this.rings.push(ring2);

    // 6. Glowing City Nodes (Bengaluru HQ, Dubai, Singapore, London, San Jose)
    const nodeCoords = [
      { lat: 12.97, lon: 77.59, name: 'Bengaluru HQ', color: 0x10b981, isHQ: true }, // Green (India HQ)
      { lat: 25.20, lon: 55.27, name: 'Dubai NRI Hub', color: 0x8b5cf6, isHQ: false }, // Purple (NRI Hub)
      { lat: 1.35, lon: 103.81, name: 'Singapore Hub', color: 0x38bdf8, isHQ: false },
      { lat: 51.50, lon: -0.12, name: 'London UK', color: 0xf59e0b, isHQ: false },
      { lat: 37.33, lon: -121.88, name: 'San Jose USA', color: 0xec4899, isHQ: false }
    ];

    const hqPos = this.latLonToVector3(12.97, 77.59, globeRadius);

    const nodesGroup = new THREE.Group();
    nodeCoords.forEach(node => {
      const pos = this.latLonToVector3(node.lat, node.lon, globeRadius);

      const dotGeo = new THREE.SphereGeometry(node.isHQ ? 5.5 : 4, 16, 16);
      const dotMat = new THREE.MeshBasicMaterial({ color: node.color });
      const dotMesh = new THREE.Mesh(dotGeo, dotMat);
      dotMesh.position.copy(pos);
      nodesGroup.add(dotMesh);

      // Light glow aura for node
      const auraGeo = new THREE.SphereGeometry(node.isHQ ? 12 : 8, 16, 16);
      const auraMat = new THREE.MeshBasicMaterial({ color: node.color, transparent: true, opacity: node.isHQ ? 0.45 : 0.25 });
      const aura = new THREE.Mesh(auraGeo, auraMat);
      aura.position.copy(pos);
      nodesGroup.add(aura);

      // 7. Dynamic 3D Curved Arcs connecting India HQ to Global NRI Hubs
      if (!node.isHQ) {
        // Compute midpoint arched high above surface
        const mid = new THREE.Vector3().addVectors(hqPos, pos).multiplyScalar(0.5);
        const distance = hqPos.distanceTo(pos);
        const altitude = globeRadius + Math.max(30, distance * 0.28);
        mid.normalize().multiplyScalar(altitude);

        const curve = new THREE.QuadraticBezierCurve3(hqPos, mid, pos);
        const points = curve.getPoints(50);
        const arcGeo = new THREE.BufferGeometry().setFromPoints(points);
        const arcMat = new THREE.LineBasicMaterial({
          color: node.color,
          transparent: true,
          opacity: 0.4,
          blending: THREE.AdditiveBlending
        });
        const arcLine = new THREE.Line(arcGeo, arcMat);
        nodesGroup.add(arcLine);

        // Moving pulse packet along curve
        const pulseGeo = new THREE.SphereGeometry(2.5, 8, 8);
        const pulseMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);
        nodesGroup.add(pulseMesh);

        this.arcParticles.push({
          mesh: pulseMesh,
          curve: curve,
          progress: Math.random(),
          speed: 0.003 + Math.random() * 0.003
        });
      }
    });
    this.globe.add(nodesGroup);

    // 8. Ambient Particle Starfield
    const particleCount = 300;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);

    const colorPalette = [
      new THREE.Color(0x6366f1),
      new THREE.Color(0x38bdf8),
      new THREE.Color(0xa855f7),
      new THREE.Color(0x10b981)
    ];

    for (let i = 0; i < particleCount * 3; i += 3) {
      positions[i] = (Math.random() - 0.5) * 1700;
      positions[i + 1] = (Math.random() - 0.5) * 1300;
      positions[i + 2] = (Math.random() - 0.5) * 900 - 100;

      const c = colorPalette[Math.floor(Math.random() * colorPalette.length)];
      colors[i] = c.r;
      colors[i + 1] = c.g;
      colors[i + 2] = c.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 3.5,
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending
    });

    this.particles = new THREE.Points(geometry, material);
    this.scene.add(this.particles);
  }

  // -------------------------------------------------------------
  // 3D TILT ENGINE (Card Parallax, Specular Glare, Physics Elevation)
  // -------------------------------------------------------------
  init3DTiltEffects() {
    // Disable on mobile/touch screens to prevent screen wobbling
    if (window.innerWidth <= 992 || 'ontouchstart' in window || (navigator.maxTouchPoints && navigator.maxTouchPoints > 0)) {
      return;
    }

    // Only apply 3D tilt to compact KPI stat cards, hero widgets, and login buttons (NOT large form containers or modals)
    const selector = '.stat-card, .kpi-card, .login-card, .punch-card-hero, .quick-login-btn, .demo-pill-btn';

    const attachTilt = (el) => {
      if (window.innerWidth <= 992) return;
      if (el.dataset.hasTilt) return;
      el.dataset.hasTilt = 'true';
      el.classList.add('perspective-3d-card');

      // Specular Glare overlay
      let glare = el.querySelector('.card-3d-glare');
      if (!glare) {
        glare = document.createElement('div');
        glare.className = 'card-3d-glare';
        el.appendChild(glare);
      }

      el.addEventListener('mousemove', (e) => {
        if (window.innerWidth <= 992) return;
        const rect = el.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;

        const maxDeg = 6;
        const rotateX = ((y - centerY) / centerY) * -maxDeg;
        const rotateY = ((x - centerX) / centerX) * maxDeg;

        el.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(6px)`;
        
        // Dynamic specular glare position
        const glareX = (x / rect.width) * 100;
        const glareY = (y / rect.height) * 100;
        glare.style.background = `radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.14) 0%, transparent 60%)`;
        glare.style.opacity = '1';
      });

      el.addEventListener('mouseleave', () => {
        el.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0px)';
        el.style.transition = 'transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)';
        glare.style.opacity = '0';
        setTimeout(() => {
          el.style.transition = '';
        }, 400);
      });

      el.addEventListener('mouseenter', () => {
        el.style.transition = 'none';
      });
    };

    // Initial scan
    document.querySelectorAll(selector).forEach(attachTilt);

    // Mutation observer to dynamically attach to new elements rendered by SPA views
    const observer = new MutationObserver(() => {
      document.querySelectorAll(selector).forEach(attachTilt);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  bindEvents() {
    window.addEventListener('resize', () => {
      this.windowHalfX = window.innerWidth / 2;
      this.windowHalfY = window.innerHeight / 2;
      if (this.camera && this.renderer) {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        if (this.globe) {
          this.globe.position.set(window.innerWidth > 900 ? 250 : 0, -15, -80);
        }
      }
    });

    window.addEventListener('mousemove', (e) => {
      this.targetMouseX = (e.clientX - this.windowHalfX) * 0.0006;
      this.targetMouseY = (e.clientY - this.windowHalfY) * 0.0006;
    });

    // Pause WebGL rendering when tab is not visible to maximize battery and performance
    document.addEventListener('visibilitychange', () => {
      this.is3DActive = !document.hidden;
    });
  }

  animate() {
    this.rafId = requestAnimationFrame(() => this.animate());

    if (!this.is3DActive || this.isReducedMotion) return;

    // Smooth cursor inertia interpolation (lerp)
    this.mouseX += (this.targetMouseX - this.mouseX) * 0.05;
    this.mouseY += (this.targetMouseY - this.mouseY) * 0.05;

    // Rotate 3D Globe with gentle auto-orbit and mouse parallax (without compounding velocity)
    this.baseRotation += 0.0018;
    if (this.globe) {
      this.globe.rotation.y = this.baseRotation + this.mouseX * 0.8;
      this.globe.rotation.x = this.mouseY * 0.5;
    }

    // Counter-rotate Orbital Rings
    if (this.rings && this.rings.length >= 2) {
      this.rings[0].rotation.z += 0.003;
      this.rings[1].rotation.z -= 0.0025;
    }

    // Animate Data Packets along Hub Arcs
    if (this.arcParticles && this.arcParticles.length > 0) {
      this.arcParticles.forEach(p => {
        p.progress += p.speed;
        if (p.progress > 1) p.progress = 0;
        const pt = p.curve.getPoint(p.progress);
        p.mesh.position.copy(pt);
      });
    }

    // Rotate Particle Field
    if (this.particles) {
      this.particles.rotation.y -= 0.0004;
      this.particles.rotation.x = -this.mouseY * 0.2;
    }

    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }
}

// Single Safe Initialization
function initNexa3D() {
  if (!window.nexa3D) {
    window.nexa3D = new Nexa3DEngine();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initNexa3D);
} else {
  initNexa3D();
}
