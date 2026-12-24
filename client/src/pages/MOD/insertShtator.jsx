import React, { useState } from 'react';

const InsertShtator = () => {
  const [shtatorFullName, setshtatorFullName] = useState('');
  const [shtatorIsActive, setshtatorIsActive] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const ShtatorData = {
      shtatorFullName: shtatorFullName,
      shtatorIsActive: shtatorIsActive
    };

    try {
      const response = await fetch('http://localhost:5000/api/shtator', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(ShtatorData)
      });

      if (!response.ok) {
        throw new Error('Network response was not ok');
      }

      const result = await response.json();
      console.log('Shtator added successfully:', result);
    } catch (error) {
      console.error('There was a problem with the fetch operation:', error);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div>
        <label>
          shtatorFullName:
          <input type="text" value={shtatorFullName} onChange={(e) => setshtatorFullName(e.target.value)} required />
        </label>
      </div>
      <div>
        <label>
          shtatorIsActive:
          <input type="checkbox" checked={shtatorIsActive} onChange={(e) => setshtatorIsActive(e.target.checked)} />
        </label>
      </div>
      <button type="submit">Insert Shtator</button>
    </form>
  );
};

export default InsertShtator;
